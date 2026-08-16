import {
  deleteFilesUnderPrefix,
  deleteObject,
  getMediaUrl,
  putObject,
} from "../../lib/s3";
import { NotFoundError } from "../../utils/custom-errors";
import { DrizzleTxManager, UnitOfWork } from "../shared/drizzle-tx-manager";
import * as v from "valibot";
import { DocsRepository } from "./doc.repo";
import {
  DocSnap,
  DocFileInput,
  Doc,
  DocInput,
  DocWithTags,
  DocWithTagsInput,
  DocWithTagsUpdateInput,
} from "./doc.schema";

export class DocsService {
  constructor(
    private docsRepo = new DocsRepository(),
    private txManager = new DrizzleTxManager(),
  ) {}

  async findAllWithTags(authorId: string): Promise<DocWithTags[]> {
    return this.docsRepo.readAllWithTags(authorId);
  }
  async find(authorId: string, docId: string): Promise<Doc> {
    const doc = await this.docsRepo.find(authorId, docId);
    if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${docId}`);
    return doc;
  }

  async readWithTags(authorId: string, docId: string) {
    const doc = await this.docsRepo.readWithTags(authorId, docId);
    if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${docId}`);
    return doc;
  }

  async create(input: DocInput): Promise<Doc | null> {
    return this.docsRepo.create(input);
  }
  async createWithTags(input: DocWithTagsInput): Promise<DocWithTags | null> {
    return this.txManager.run(async (uow) => {
      const { title, content, remark, authorId, tags } = input;

      const doc = await uow.docsRepo.create({
        title,
        content,
        remark,
        authorId,
      });
      if (!doc) return null;

      if (tags && tags.length > 0) {
        await this.attachTags(uow, authorId, doc.id, tags);
      }

      return uow.docsRepo.readWithTags(authorId, doc.id);
    });
  }

  async updateWithTags(input: DocWithTagsUpdateInput) {
    return this.txManager.run(async (uow) => {
      const { id, authorId, title, content, remark, tags, takeSnap } = input;

      if (takeSnap) {
        const doc = await uow.docsRepo.find(authorId, id);
        if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${id}`);
        const newSnap = await uow.docsRepo.createSnap({
          docId: id,
          content: doc.content,
          remark: doc.remark,
          authorId,
        });
      }

      const updatedDoc = await uow.docsRepo.update({
        id,
        authorId,
        title,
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

      return uow.docsRepo.readWithTags(authorId, id);
    });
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
    const putResult = await putObject(
      objectKey,
      input.file.stream(),
      input.type,
    );
    const attached = await this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.find(input.ownerId, input.docId);
      if (!doc)
        throw new NotFoundError(`Doc Does not exit with Id: ${input.docId}`);
      return await uow.docsRepo.attachFile({
        ...input,
        mediaKey: key,
        name: input.file.name,
      });
    });
    return attached;
  }

  async deleteFile(ownerId: string, docId: string, fileKey: string) {
    const objectKey = `user/${ownerId}/docs/${docId}/files/${fileKey}`;
    await deleteObject(objectKey);
    const deletedFile = await this.docsRepo.dettachFile({
      ownerId,
      docId,
      fileKey,
    });
    if (!deletedFile)
      throw new NotFoundError("File already Deleted Or Not Found");
    return deletedFile;
  }

  async getAllSnaps(
    authorId: string,
    docId: string,
    limit?: number,
    offset?: number
  ) {
    const snaps = await this.docsRepo.getAllSnaps(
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

  async createSnap(authorId: string, docId: string): Promise<DocSnap | null> {
    return this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.find(authorId, docId);
      if (!doc) throw new NotFoundError(`Doc Does not exit with Id: ${docId}`);
      const newSnap = await uow.docsRepo.createSnap({
        docId,
        content: doc.content,
        remark: doc.remark,
        authorId,
      });
      return newSnap;
    });
  }

  async restoreSnap(
    authorId: string,
    docId: string,
    snapId: string,
    backup: boolean | undefined,
  ) {
    return this.txManager.run(async (uow) => {
      const restoreFrom = await uow.docsRepo.findSnap({
        authorId,
        docId,
        snapId,
      });
      if (!restoreFrom) throw new NotFoundError("Doc Or Snap does not exist");

      if (backup) {
        const doc = await uow.docsRepo.find(authorId, docId);
        if (!doc) throw new NotFoundError();

        await uow.docsRepo.createSnap({
          docId,
          content: doc.content,
          remark: doc.remark,
          authorId,
        });
      }

      const restored = await uow.docsRepo.update({
        authorId,
        id: docId,
        content: restoreFrom.content,
        remark: restoreFrom.remark,
      });
      return restored;
    });
  }

  async destroy(authorId: string, docId: string) {
    await deleteFilesUnderPrefix(`user/${authorId}/docs/${docId}/`);

    const deleted = await this.docsRepo.destroy(docId, authorId);
    if (!deleted)
      throw new NotFoundError(`Doc Does not exit with Id: ${docId}`);
    return deleted;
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
