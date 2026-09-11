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
    if (this.docsRepo.delDocCompleteCache)
      await this.docsRepo.delDocCompleteCache(input.authorId, input.id);
    return updatedDoc;
  }

  async createWithTags(input: DocWithTagsInput): Promise<DocWithTags | null> {
    const completeDoc = await this.txManager.run(async (uow) => {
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
        await this.attachTags(uow, authorId, doc.id, tags, []);
      }
      return uow.docsRepo.findComplete(authorId, doc.id);
    });
    if (completeDoc && this.docsRepo.setDocPreviews) {
      const { content, tags, ...docPreview } = completeDoc;
      await this.docsRepo.setDocPreviews(input.authorId, docPreview);
    }
    return completeDoc;
  }

  async updateWithTags(
    input: DocWithTagsUpdateInput,
    backup: boolean | undefined,
  ) {
    const { completeDoc, newSnap } = await this.txManager.run(async (uow) => {
      const { id, authorId, title, tags, content, preview, remark } = input;
      let newSnap;
      const doc = await uow.docsRepo.findComplete(authorId, id);
      if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${id}`);
      if (backup === true) {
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

      // If tags were explicitly provided in input
      if (tags !== undefined) {
        if (tags.length === 0) await uow.docsRepo.removeAllTags(doc.id);
        else await this.attachTags(uow, authorId, doc.id, tags, doc.tags);
      }

      const completeDoc = await uow.docsRepo.findComplete(authorId, id);
      return { completeDoc, newSnap };
    });

    if (
      completeDoc &&
      this.docsRepo.setDocPreviews &&
      this.docsRepo.setSnapPreviews &&
      this.docsRepo.delDocCompleteCache
    ) {
      const { content, tags, ...docPreview } = completeDoc;
      await this.docsRepo.delDocCompleteCache(input.authorId, input.id);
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
    givenTags: TagInput[],
    existingTags: ExistingTag[],
  ) {
    const { toAttach, toDetach } = diffTags(
      existingTags,
      sanitizeTagsInput(givenTags),
    );

    if (toDetach.length > 0)
      await uow.docsRepo.removeTags(
        toDetach.map((t) => t.id),
        docId,
      );
    if (toAttach.length === 0) return null;
    const createdTags = await uow.tagsRepo.findOrCreateMany(
      toAttach.map((t) => {
        return { authorId, name: t.name, id: t.id };
      }),
    );
    if (createdTags.length !== toAttach.length) throw new NotFoundError();
    const attached = await uow.docsRepo.addTags(
      createdTags.map((t) => {
        return { docId, tagId: t.id };
      }),
    );
    return attached;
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
      this.docsRepo.delDocCompleteCache
    ) {
      const { content, ...docPreview } = restored;
      await this.docsRepo.delDocCompleteCache(authorId, docId);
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
    if (this.docsRepo.destroyDocCache)
      await this.docsRepo.destroyDocCache(authorId, docId);
    return doc;
  }
}

export function sanitizeTagsInput(tagsInput: TagInput[]): TagInput[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const sanitized: TagInput[] = [];

  for (const tag of tagsInput) {
    const normalizedName = tag.name.trim().toLowerCase();

    // Skip duplicate IDs or duplicate Names
    if (tag.id && seenIds.has(tag.id)) continue;
    if (seenNames.has(normalizedName)) continue;

    if (tag.id) seenIds.add(tag.id);
    seenNames.add(normalizedName);

    sanitized.push(tag);
  }

  return sanitized;
}

type ExistingTag = {
  id: string;
  name: string;
  authorId: string;
};

type TagInput = {
  id?: string | undefined;
  name: string;
  authorId: string;
};

type TagDiffResult = {
  toAttach: TagInput[];
  toDetach: ExistingTag[];
};

export function diffTags(
  existingTags: ExistingTag[],
  tagsInput: TagInput[],
): TagDiffResult {
  // 1. Index existing tags for O(1) lookups by ID and composite key
  const existingById = new Map<string, ExistingTag>();
  const existingByKey = new Map<string, ExistingTag>();

  for (const tag of existingTags) {
    existingById.set(tag.id, tag);
    existingByKey.set(`${tag.authorId}:${tag.name.toLowerCase()}`, tag);
  }

  const matchedExistingIds = new Set<string>();
  const toAttach: TagInput[] = [];

  // 2. Identify input tags to attach vs existing tags to retain
  for (const input of tagsInput) {
    let matchedTag: ExistingTag | undefined;

    if (input.id) {
      matchedTag = existingById.get(input.id);
    } else {
      // Fallback match by authorId + name if input lacks an ID
      const key = `${input.authorId}:${input.name.toLowerCase()}`;
      matchedTag = existingByKey.get(key);
    }

    if (matchedTag) {
      matchedExistingIds.add(matchedTag.id);
    } else {
      toAttach.push(input);
    }
  }

  // 3. Any existing tag not matched by the incoming request must be detached
  const toDetach = existingTags.filter(
    (tag) => !matchedExistingIds.has(tag.id),
  );

  return { toAttach, toDetach };
}
