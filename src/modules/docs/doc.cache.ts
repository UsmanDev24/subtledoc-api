import { redis } from "../../lib/redis";
import debug from "debug";
import { DocsRepository, DocsRepo } from "./doc.repo";
import { DocWithTags, DocSnap, DocPreview, DocSnapPreview } from "./doc.schema";

import { type DBOrTx, db as defaultDb } from "../../db/drizzle";

import { type RedisClientType } from "redis";

const TTL_SECONDS = 60 * 3;
const log = debug("app:docs-cache");
log.color  = "5"
const logSet = debug("app:docs-cache-write");
logSet.color = "3"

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

  private orderKey(cacheKey: string) {
    return `${cacheKey}:order`;
  }
  private async hGetAllList(cacheKey: string) {
    const ids = await this.cache.zRange(this.orderKey(cacheKey), 0, -1, {
      REV: true,
    });
    if (ids.length === 0) return null;
    const payloads = await this.cache.hmGet(cacheKey, ids);
    return payloads.filter(Boolean).map((json) => JSON.parse(json as string));
  }

  private async hSetList(
    cacheKey: string,
    data: { id: string; [key: string]: any }[],
    getTimestamp: (item: { id: string; [key: string]: any }) => number,
  ) {
    if (data.length === 0) return null;
    const fields: Record<string, string> = {};
    for (const doc of data) fields[doc.id] = JSON.stringify(doc);

    const orderKey = this.orderKey(cacheKey);

    await this.cache
      .multi()
      .hSet(cacheKey, fields)
      .zAdd(
        orderKey,
        data.map((doc) => ({ score: getTimestamp(doc), value: doc.id })),
      )
      .expire(cacheKey, TTL_SECONDS)
      .expire(orderKey, TTL_SECONDS)
      .exec();
  }

  private async hSetOne(
    cacheKey: string,
    id: string,
    doc: { [x: string]: any },
    timestamp: number,
  ): Promise<void> {
    const orderKey = this.orderKey(cacheKey);

    await this.cache
      .multi()
      .hSet(cacheKey, id, JSON.stringify(doc))
      .zAdd(orderKey, { score: timestamp, value: id })
      .expire(cacheKey, TTL_SECONDS)
      .expire(orderKey, TTL_SECONDS)
      .exec();
  }

  private async hGetOne(cacheKey: string, id: string) {
    const cached = await this.cache.hGet(cacheKey, id);
    if (cached) {
      return JSON.parse(cached);
    }
    return null;
  }

  private async hDelOne(cacheKey: string, id: string): Promise<void> {
    await this.cache
      .multi()
      .hDel(cacheKey, id)
      .zRem(this.orderKey(cacheKey), id)
      .exec();
  }

  async findAllPreviews(authorId: string): Promise<DocPreview[]> {
    const cacheKey = this.previewsKey(authorId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached) {
      log(" Docs FindAllPreview Cache Hit");
      return cached;
    }
    const previews = await this.docsRepo.findAllPreviews(authorId);
    await this.hSetList(cacheKey, previews, (p) =>
      new Date(p.updatedAt).getTime(),
    );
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
    if (cached) {
      log(" Docs Find Complete Cache Hit");
      return cached;
    }
    const doc = await this.docsRepo.findComplete(authorId, id);
    if (doc)
      await this.hSetOne(
        cacheKey,
        doc.id,
        doc,
        new Date(doc.updatedAt).getTime(),
      );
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
    if (cached) {
      log(" Docs FIND ALL SNAPS Cache Hit");
      return cached;
    }

    const previews = await this.docsRepo.findAllSnaps(authorId, docId);
    if (previews)
      await this.hSetList(cacheKey, previews, (p) =>
        new Date(p.createdAt).getTime(),
      );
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
    if (cached) {
      log(" Docs FIND SNAP Cache Hit");
      return cached;
    }
    const snap = await this.docsRepo.findSnap({ authorId, docId, snapId });
    if (snap)
      await this.hSetOne(
        cacheKey,
        snap.id,
        snap,
        new Date(snap.createdAt).getTime(),
      );
    return snap;
  }

  async setSnapPreviews(
    authorId: string,
    docId: string,
    snap: DocSnapPreview,
  ): Promise<void> {
    const cacheKey = this.snapPreviewskey(authorId, docId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached)
      logSet(" set snap previews")
      await this.hSetOne(
        cacheKey,
        snap.id,
        snap,
        new Date(snap.createdAt).getTime(),
      );
  }

  async setDocPreviews(authorId: string, doc: DocPreview) {
    const cacheKey = this.previewsKey(authorId);
    const cached = await this.hGetAllList(cacheKey);
    if (cached) {
      logSet(" set docs previews")
      await this.hSetOne(
        cacheKey,
        doc.id,
        doc,
        new Date(doc.updatedAt).getTime(),
      );
    }
  }
  // This will only delete one doc from this.completeDocsKey
  async delDocCompleteCache(authorId: string, docId: string) {
    const docCompleteKey = this.completeDocsKey(authorId);
    await this.hDelOne(docCompleteKey, docId);
  }

  async destroyDocCache(authorId: string, docId: string): Promise<void> {
    const previewsKey = this.previewsKey(authorId);
    const completeDocsKey = this.completeDocsKey(authorId);
    const snapPreviewsKey = this.snapPreviewskey(authorId, docId);
    const completeSnapKey = this.completeSnapKey(authorId, docId);

    await Promise.all([
      this.hDelOne(previewsKey, docId),
      this.hDelOne(completeDocsKey, docId),

      this.cache.unlink([
        snapPreviewsKey,
        this.orderKey(snapPreviewsKey),
        completeSnapKey,
        this.orderKey(completeSnapKey),
      ]),
    ]);
  }
}
