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
import { DrizzleTxManager, UnitOfWork } from "../common/drizzle-tx-manager";
import * as v from "valibot";
import { DocsRepo, DocsRepository } from "./doc.repo";
import {
  DocSnap,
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
      const { tags, ...docInput } = input;

      const doc = await uow.docsRepo.create(docInput);
      if (!doc) return null;

      if (tags && tags.length > 0) {
        await this.attachTags(uow, docInput.authorId, doc.id, tags, []);
      }
      return uow.docsRepo.findComplete(docInput.authorId, doc.id);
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
      const { tags, authorId, id, ...docUpdateInput } = input;
      let newSnap;
      const doc = await uow.docsRepo.findComplete(authorId, id);
      if (!doc) throw new NotFoundError(`Doc Not Found with Id: ${id}`);
      if (backup === true) {
        newSnap = await uow.docsRepo.createSnap({
          docId: doc.id,
          ...doc,
        });
      }

      const updatedDoc = await uow.docsRepo.update({
        ...docUpdateInput,
        authorId,
        id,
      });
      if (!updatedDoc)
        throw new NotFoundError(`Doc Not Found with Id: ${doc.id}`);

      // If tags were explicitly provided in input
      if (tags !== undefined) {
        if (tags.length === 0) await uow.docsRepo.removeAllTags(id);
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
          docId: doc.id,
          ...doc,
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

        newSnap = await uow.docsRepo.createSnap({ docId: doc.id, ...doc });
      }
      const { id, ...toRestore } = restoreFrom;
      const restored = await uow.docsRepo.update({
        id: docId,
        ...toRestore,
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
    const doc = await this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.destroy(docId, authorId);
      if (!doc) throw new NotFoundError(`Doc Does not exit with Id: ${docId}`);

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
