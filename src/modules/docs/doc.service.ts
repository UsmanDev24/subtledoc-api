import {
  deleteFilesUnderPrefix,
  deleteObject,
  getMediaUrl,
  putObject,
} from "../../lib/s3";
import {
  BadRequestError,
  GlobalStorageFullError,
  NotFoundError,
  UserQuotaExceededError,
} from "../../utils/custom-errors";
import { DrizzleTxManager, UnitOfWork } from "../shared/drizzle-tx-manager";
import * as v from "valibot";
import { DocsRepo, DocsRepository } from "./doc.repo";
import {
  DocSnap,
  DocFileInput,
  Doc,
  DocInput,
  DocWithTags,
  DocWithTagsInput,
  DocWithTagsUpdateInput,
  DocPreview,
  DocUpdateInput,
} from "./doc.schema";
import { getBucketSize, getUserStorageLimit } from "../../utils/bucket-limits";
import { DocsCacheRepository } from "./doc.cache";

const CACHE_ENABLED = process.env.CACHE_ENABLED === "true";

export class DocsService {
  constructor(
    private docsRepo: DocsRepo = CACHE_ENABLED
      ? new DocsCacheRepository()
      : new DocsRepository(),
    private txManager = new DrizzleTxManager(),
  ) {}

  async getAllPreviews(authorId: string) {
    return this.docsRepo.findAllPreviews(authorId);
  }

  async getPreview(authorId: string, docId: string): Promise<DocPreview> {
    const doc = await this.docsRepo.findPreview(authorId, docId);
    if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${docId}`);
    return doc;
  }

  async getComplete(authorId: string, docId: string) {
    const doc = await this.docsRepo.findComplete(authorId, docId);
    if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${docId}`);
    return doc;
  }

  async create(input: DocInput): Promise<Doc | null> {
    return this.docsRepo.create(input);
  }

  async update(input: DocUpdateInput) {
    const updatedDoc = await this.docsRepo.update(input);
    if (!updatedDoc) throw new NotFoundError();
    if (this.docsRepo.delDocsCache)
      await this.docsRepo.delDocsCache(input.authorId, input.id);
    return updatedDoc;
  }

  async createWithTags(input: DocWithTagsInput): Promise<DocWithTags | null> {
    return this.txManager.run(async (uow) => {
      const { title, content, preview, remark, authorId, tags } = input;

      const doc = await uow.docsRepo.create({
        title,
        content,
        remark,
        preview,
        authorId,
      });
      if (!doc) return null;

      if (tags && tags.length > 0) {
        await this.attachTags(uow, authorId, doc.id, tags);
      }

      return uow.docsRepo.findComplete(authorId, doc.id);
    });
  }

  async updateWithTags(
    input: DocWithTagsUpdateInput,
    backup: boolean | undefined,
  ) {
    const { completeDoc, newSnap } = await this.txManager.run(async (uow) => {
      const { id, authorId, title, tags, content, preview, remark } = input;
      let newSnap;
      if (backup === true) {
        const doc = await uow.docsRepo.find(authorId, id);
        if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${id}`);
        newSnap = await uow.docsRepo.createSnap({
          docId: id,
          content: doc.content,
          remark: doc.remark,
          preview: doc.preview,
          authorId,
        });
      }

      const updatedDoc = await uow.docsRepo.update({
        id,
        authorId,
        title,
        preview,
        content,
        remark,
      });
      if (!updatedDoc) throw new NotFoundError(`Doc Not Found with Id: ${id}`);

      // If tags were explicitly provided in input, clear existing and re-attach
      if (tags !== undefined) {
        await uow.docsRepo.removeAllTags(updatedDoc.id);
        if (tags.length > 0) {
          await this.attachTags(uow, authorId, updatedDoc.id, tags);
        }
      }

      const completeDoc = await uow.docsRepo.findComplete(authorId, id);
      return { completeDoc, newSnap };
    });

    if (
      completeDoc &&
      this.docsRepo.setDocPreviews &&
      this.docsRepo.setSnapPreviews &&
      this.docsRepo.delDocsCache
    ) {
      const { content, tags, ...docPreview } = completeDoc;
      await this.docsRepo.delDocsCache(input.authorId, input.id);
      await this.docsRepo.setDocPreviews(input.authorId, docPreview);
      if (newSnap) {
        const { content, ...snapPreview } = newSnap;
        await this.docsRepo.setSnapPreviews(
          input.authorId,
          input.id,
          snapPreview,
        );
      }
    }

    return completeDoc;
  }

  private async attachTags(
    uow: UnitOfWork,
    authorId: string,
    docId: string,
    tags: any[],
  ) {
    const tagsInput = snitizeTagsInput(tags);

    const newAndExisTags = await uow.tagsRepo.createMany(
      tagsInput.map((v) => ({ authorId, name: v.name, id: v.id })),
    );

    if (newAndExisTags.length !== tagsInput.length) {
      throw new NotFoundError("Given Tags Ids Does Not Exit", 404);
    }

    await uow.docsRepo.addTags(
      newAndExisTags.map((v) => ({ tagId: v.id, docId })),
    );
  }

  async getFileUrl(ownerId: string, docId: string, fileKey: string) {
    const file = await this.docsRepo.findFile(ownerId, docId, fileKey);
    if (!file) throw new NotFoundError();
    const objectKey = `user/${ownerId}/docs/${docId}/files/${fileKey}`;

    const signedUrl = await getMediaUrl(objectKey, file.type, file.name ?? "");
    return signedUrl;
  }

  async attachFile(input: DocFileInput) {
    const key = crypto.randomUUID();
    const objectKey = `user/${input.ownerId}/docs/${input.docId}/files/${key}`;

    // Phase 1: reserve quota + validate, no external I/O yet
    await this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.existsById(input.ownerId, input.docId);
      if (!doc) {
        throw new NotFoundError(`Doc does not exist with Id: ${input.docId}`);
      }

      const globalStorage = await uow.bucketUsageRepo.updateUsage(
        input.file.size,
      );
      if (
        globalStorage.bytes_used &&
        globalStorage.bytes_used > getBucketSize()
      ) {
        throw new GlobalStorageFullError();
      }

      const storage = await uow.usersRepo.updateUsedStorage(
        input.ownerId,
        input.file.size,
      );
      if (storage.bytes_used && storage.bytes_used > getUserStorageLimit()) {
        throw new UserQuotaExceededError();
      }
    });

    // Phase 2: external upload, outside the DB transaction
    try {
      await putObject(objectKey, input.file.stream(), input.type);
    } catch (err) {
      // compensate: release the reserved quota since the upload failed
      await this.txManager.run(async (uow) => {
        await uow.bucketUsageRepo.updateUsage(-input.file.size);
        await uow.usersRepo.updateUsedStorage(input.ownerId, -input.file.size);
      });
      throw err;
    }

    // Phase 3: record the attached file
    return await this.txManager.run(async (uow) => {
      return await uow.docsRepo.attachFile({
        ...input,
        mediaKey: key,
        name: input.file.name,
      });
    });
  }

  async dettachFile(ownerId: string, docId: string, fileKey: string) {
    const file = await this.docsRepo.dettachFile({
      ownerId,
      docId,
      fileKey,
    });
    if (!file) throw new NotFoundError();
    return file;
  }

  async deleteFile(ownerId: string, docId: string, fileKey: string) {
    const objectKey = `user/${ownerId}/docs/${docId}/files/${fileKey}`;
    await deleteObject(objectKey);

    const deletedFile = await this.txManager.run(async (uow) => {
      const file = await uow.docsRepo.dettachFile({
        ownerId,
        docId,
        fileKey,
      });
      if (!file) throw new NotFoundError();
      await uow.bucketUsageRepo.updateUsage(-file.size);
      await uow.usersRepo.updateUsedStorage(ownerId, -file.size);
      return file;
    });

    return deletedFile;
  }

  async getAllSnaps(
    authorId: string,
    docId: string,
    limit?: number,
    offset?: number,
  ) {
    const snaps = await this.docsRepo.findAllSnaps(
      authorId,
      docId,
      limit,
      offset,
    );
    return snaps;
  }

  async getSnap(
    authorId: string,
    docId: string,
    snapId: string,
  ): Promise<DocSnap> {
    const snap = await this.docsRepo.findSnap({
      authorId,
      docId,
      snapId,
    });
    if (!snap) throw new NotFoundError("snap does not exist");
    return snap;
  }

  async createSnap(authorId: string, docId: string) {
    const { content, ...snapPreview } = await this.txManager.run(
      async (uow) => {
        const doc = await uow.docsRepo.find(authorId, docId);
        if (!doc)
          throw new NotFoundError(`Doc Does not exit with Id: ${docId}`);
        const newSnap = await uow.docsRepo.createSnap({
          docId,
          content: doc.content,
          remark: doc.remark,
          preview: doc.preview,
          authorId,
        });
        return newSnap;
      },
    );
    if (this.docsRepo.setSnapPreviews)
      await this.docsRepo.setSnapPreviews(authorId, docId, snapPreview);
    return { ...snapPreview, content };
  }

  async restoreSnap(
    authorId: string,
    docId: string,
    snapId: string,
    backup: boolean | undefined,
  ) {
    const { restored, newSnap } = await this.txManager.run(async (uow) => {
      const restoreFrom = await uow.docsRepo.findSnap({
        authorId,
        docId,
        snapId,
      });
      if (!restoreFrom) throw new NotFoundError("Doc Or Snap does not exist");
      let newSnap;
      if (backup) {
        const doc = await uow.docsRepo.find(authorId, docId);
        if (!doc) throw new NotFoundError();

        newSnap = await uow.docsRepo.createSnap({
          docId,
          content: doc.content,
          remark: doc.remark,
          preview: doc.preview,
          authorId,
        });
      }

      const restored = await uow.docsRepo.update({
        authorId,
        id: docId,
        content: restoreFrom.content,
        preview: restoreFrom.preview,
        remark: restoreFrom.remark,
      });
      return { restored, newSnap };
    });
    if (
      restored &&
      this.docsRepo.setDocPreviews &&
      this.docsRepo.setSnapPreviews &&
      this.docsRepo.delDocsCache
    ) {
      const { content, ...docPreview } = restored;
      await this.docsRepo.delDocsCache(authorId, docId);
      await this.docsRepo.setDocPreviews(authorId, docPreview);
      if (newSnap) {
        const { content, ...snapPreview } = newSnap;
        await this.docsRepo.setSnapPreviews(authorId, docId, snapPreview);
      }
    }
    return restored;
  }

  async destroy(authorId: string, docId: string) {
    await deleteFilesUnderPrefix(`user/${authorId}/docs/${docId}/`);

    const doc = await this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.destroy(docId, authorId);
      if (!doc) throw new NotFoundError(`Doc Does not exit with Id: ${docId}`);
      const bytesUsed = await uow.docsRepo.getBytesUsed(authorId);
      if (bytesUsed > 0) {
        await uow.usersRepo.updateUsedStorage(authorId, -bytesUsed);
        await uow.bucketUsageRepo.updateUsage(-bytesUsed);
      }
      return doc;
    });
    if (this.docsRepo.destroyAllCache)
      await this.docsRepo.destroyAllCache(authorId, docId);
    return doc;
  }
}

function snitizeTagsInput(
  tagsInput: {
    id?: string | undefined;
    name: string;
    authorId: string;
  }[],
) {
  const snitizeTags: {
    id?: string | undefined;
    name: string;
    authorId: string;
  }[] = [];
  tagsInput.reduce((a, v) => {
    if (v.id && !a.has(v.id) && !a.has(v.name)) {
      snitizeTags.push({ authorId: v.authorId, id: v.id, name: v.name });
    } else if (!a.has(v.name)) {
      snitizeTags.push({ authorId: v.authorId, name: v.name });
    }
    v.id ? a.add(v.id) : a.add(v.name);
    a.add(v.name);

    return a;
  }, new Set());
  return snitizeTags;
}
const d = new DocsService();
