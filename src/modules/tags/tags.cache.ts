import { type DBOrTx, db as defaultDb } from "../../db/drizzle";
import { redis } from "../../lib/redis";
import { type RedisClientType } from "redis";
import { TagsRepository, type TagsRepo } from "./tags.repo";
import { type TagWithDocs } from "./tags.schema";
import { DocsCacheRepository } from "../docs/doc.cache";
import { DocsRepo } from "../docs/doc.repo";

const TTL_SECONDS = 60 * 3;

export class TagsCacheRepository extends TagsRepository implements TagsRepo {
  private readonly tagsRepo: TagsRepo;
  private readonly cache: RedisClientType;
  private readonly docsCache: DocsRepo;
  constructor(db: DBOrTx = defaultDb, cache: RedisClientType = redis) {
    super(db);
    this.tagsRepo = new TagsRepository(db);
    this.docsCache = new DocsCacheRepository(db);
    this.cache = cache;
  }
  private previewsKey(authorId: string) {
    return `docs:previews:${authorId}`;
  }

  private async hGetAllList<T>(cacheKey: string, ids: string[]): Promise<T[]> {
    const payloads = await this.cache.hmGet(cacheKey, ids);
    return payloads
      .filter((json): json is string => json !== null)
      .map((json) => JSON.parse(json) as T);
  }

  async findWithDocs(
    authorId: string,
    id: string,
  ): Promise<TagWithDocs | null> {
    const tag = await this.findWithDocIds(authorId, id);
    if (!tag) return null;
    if (tag.docIds.length === 0) return { ...tag, docs: [] };

    const cacheKey = this.previewsKey(authorId);
    const cached = await this.hGetAllList<DocPreview>(cacheKey, tag.docIds);
    if (cached.length === tag.docIds.length) {
      console.dir(cached, {depth: null})
      return { ...tag, docs: cached };
    }

    const allPreviews = await this.docsCache.findAllPreviews(authorId);
    const previewById = new Map(allPreviews.map((p) => [p.id, p]));
    const docs = tag.docIds
      .map((docId) => previewById.get(docId))
      .filter((p): p is DocPreview => p !== undefined);

    return { ...tag, docs };
  }
}

type DocPreview = {
  authorId: string;
  createdAt: Date;
  preview: string | null;
  id: string;
  remark: string | null;
  title: string | null;
  updatedAt: Date;
};