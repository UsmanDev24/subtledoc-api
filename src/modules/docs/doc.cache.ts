import { redis } from "../../lib/redis";

import { DocsRepository, DocsRepo } from "./doc.repo";
import { DocWithTags, DocSnap, DocPreview, DocSnapPreview } from "./doc.schema";

import { type DBOrTx, db as defaultDb } from "../../db/drizzle";

import { type RedisClientType } from "redis";

const TTL_SECONDS = 60 * 3;

export class DocsCacheRepository extends DocsRepository implements DocsRepo {
  private readonly docsRepo: DocsRepo;
  private readonly cache: RedisClientType;

  constructor(db: DBOrTx = defaultDb, cache: RedisClientType = redis) {
    super(db);
    this.docsRepo = new DocsRepository(db);
    this.cache = cache;
  }

  private previewsKey(authorId: string) {
    return `docs:previews:${authorId}`;
  }

  private completeDocsKey(authorId: string) {
    return `docs:complete:${authorId}`;
  }

  private snapPreviewskey(authorId: string, docId: string) {
    return `docs:snaps:previews:${authorId}:${docId}`;
  }

  private completeSnapKey(authorId: string, docId: string) {
    return `docs:snaps:complete:${authorId}:${docId}`;
  }

  private async hGetAllList(cacheKey: string) {
    const cached = await this.cache.hGetAll(cacheKey);

    if (cached && Object.keys(cached).length > 0) {
      
      return Object.values(cached).map((json) => JSON.parse(json));
    }
    return null;
  }

  private async hSetList(
    cacheKey: string,
    data: {
      [id: string]: any;
    }[],
  ) {
    if (data.length === 0) return null;
    const fields: Record<string, string> = {};
    for (const doc of data) fields[doc.id] = JSON.stringify(doc);
    await this.cache.hSet(cacheKey, fields);
    await this.cache.expire(cacheKey, TTL_SECONDS);
  }

  private async hGetOne(cacheKey: string, id: string) {
    const cached = await this.cache.hGet(cacheKey, id);
    if (cached) {
      
      return JSON.parse(cached);
    }
    return null;
  }

  private async hSetOne(
    cacheKey: string,
    id: string,
    doc: { [x: string]: any },
  ): Promise<void> {
    await this.cache.hSet(cacheKey, id, JSON.stringify(doc));
    await this.cache.expire(cacheKey, TTL_SECONDS);
  }

  private async hDelOne(cacheKey: string, id: string): Promise<void> {
    await this.cache.hDel(cacheKey, id);
    await this.cache.expire(cacheKey, TTL_SECONDS);
  }

  async findAllPreviews(authorId: string): Promise<DocPreview[]> {
    const cacheKey = this.previewsKey(authorId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached) return cached;
    const previews = await this.docsRepo.findAllPreviews(authorId);
    await this.hSetList(cacheKey, previews);
    return previews;
  }

  async findPreview(authorId: string, id: string): Promise<DocPreview | null> {
    const cacheKey = this.previewsKey(authorId);
    const docPreview = await this.hGetOne(cacheKey, id);

    return docPreview ?? this.docsRepo.findPreview(authorId, id);
  }

  async findComplete(
    authorId: string,
    id: string,
  ): Promise<DocWithTags | null> {
    const cacheKey = this.completeDocsKey(authorId);
    const cached = await this.hGetOne(cacheKey, id);
    if (cached) return cached;
    const doc = await this.docsRepo.findComplete(authorId, id);
    if (doc) await this.hSetOne(cacheKey, doc.id, doc);
    return doc;
  }

  async findAllSnaps(
    authorId: string,
    docId: string,
    limit?: number,
    offset?: number,
  ): Promise<DocSnapPreview[] | null> {
    const cacheKey = this.snapPreviewskey(authorId, docId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached) return cached;

    const previews = await this.docsRepo.findAllSnaps(authorId, docId);
    if (previews) await this.hSetList(cacheKey, previews);
    return previews;
  }

  async findSnap({
    authorId,
    docId,
    snapId,
  }: {
    authorId: string;
    docId: string;
    snapId: string;
  }): Promise<DocSnap | null> {
    const cacheKey = this.completeSnapKey(authorId, docId);
    const cached = this.hGetOne(cacheKey, snapId);
    if (cached) return cached;
    const snap = await this.docsRepo.findSnap({ authorId, docId, snapId });
    if (snap) await this.hSetOne(cacheKey, snap.id, snap);
    return snap;
  }

  async setSnapPreviews(
    authorId: string,
    docId: string,
    snap: DocSnapPreview,
  ): Promise<void> {
    const cacheKey = this.snapPreviewskey(authorId, docId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached) await this.hSetOne(cacheKey, snap.id, snap);
  }

  async setDocPreviews(authorId: string, doc: DocPreview) {
    const cacheKey = this.previewsKey(authorId);
    const cached = await this.hGetAllList(cacheKey);
     if (cached) {
      await this.hSetOne(cacheKey, doc.id, doc);
    }
  }

  async delDocsCache(authorId: string, docId: string) {
    const docCompleteKey = this.completeDocsKey(authorId);
    await this.hDelOne(docCompleteKey, docId);
  }

  async destroyAllCache(authorId: string, docId: string) {
    const docPreviewkey = this.previewsKey(authorId);
    const docCompleteKey = this.completeDocsKey(authorId);

    await this.cache.unlink([
      docPreviewkey,
      docCompleteKey,
      this.snapPreviewskey(authorId, docId),
      this.completeSnapKey(authorId, docId),
    ]);
  }
}
