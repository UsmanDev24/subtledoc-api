import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db as defaultDb, DBOrTx } from "../../db/drizzle";
import { tagsTable } from "../../db/schema";
import type { TagInput, Tag, TagWithDocs, TagUpdateInput, TagWithDocsIds } from "./tags.schema";

export interface TagsRepo {
  find(authorId: string, id: string): Promise<Tag | null>;
  findByName(authorId: string, name: string): Promise<Tag | null>;
  findAll(authorId: string): Promise<Tag[] | null>;
  create(input: TagInput): Promise<Tag>;
  update(input: TagUpdateInput): Promise<Tag | null>;
  findWithDocIds(authorId: string, tagId: string): Promise<TagWithDocsIds | null>;
  findOrCreateMany(input: TagInput[]): Promise<Tag[]>;
  findWithDocs(authorId: string, id: string): Promise<TagWithDocs | null>;
  destroy(authorId: string, id: string): Promise<Tag | null>;
}

export class TagsRepository implements TagsRepo {
  constructor(private db: DBOrTx = defaultDb) {}

  async find(authorId: string, id: string): Promise<Tag | null> {
    const tag = await this.db.query.tagsTable.findFirst({
      where: { authorId, id },
    });
    return tag ?? null;
  }

  async findByName(authorId: string, name: string): Promise<Tag | null> {
    const tag = await this.db.query.tagsTable.findFirst({
      where: { authorId, name },
    });
    return tag ?? null;
  }

  async findAll(authorId: string): Promise<Tag[] | null> {
    const tags = await this.db.query.tagsTable.findMany({
      where: { authorId },
    });
    return tags ?? null;
  }

  async create(input: TagInput): Promise<Tag> {
    const [tag] = await this.db
      .insert(tagsTable)
      .values(input)
      .onConflictDoNothing()
      .returning();
    return tag;
  }

  async update(input: TagUpdateInput): Promise<Tag | null> {
    const [tag] = await this.db
      .update(tagsTable)
      .set({ name: input.name })
      .where(
        and(eq(tagsTable.id, input.id), eq(tagsTable.authorId, input.authorId)),
      )
      .returning();
    return tag ?? null;
  }

  async findOrCreateMany(input: TagInput[]): Promise<Tag[]> {
    return await this.db.transaction(async (tx) => {
      // 1. Separate inputs into items with explicit IDs vs items without IDs
      const itemsWithId = input.filter(
        (item): item is TagInput & { id: string } =>
          typeof item.id === "string",
      );
      const itemsWithoutId = input.filter((item) => !item.id);

      // 2. Fetch existing tags (only query DB if IDs array is non-empty)
      let existingTags: Tag[] = [];
      if (itemsWithId.length > 0) {
        const ids = itemsWithId.map((item) => item.id);
        existingTags = await tx
          .select()
          .from(tagsTable)
          .where(inArray(tagsTable.id, ids));
      }

      // 3. Upsert tags without IDs on composite key (authorId, name)
      let newTags: Tag[] = [];
      if (itemsWithoutId.length > 0) {
        newTags = await tx
          .insert(tagsTable)
          .values(itemsWithoutId)
          .onConflictDoUpdate({
            target: [tagsTable.authorId, tagsTable.name],
            set: { name: sql`excluded.name` },
          })
          .returning();
      }

      return [...existingTags, ...newTags];
    });
  }

  async findWithDocIds(authorId: string, tagId: string): Promise<TagWithDocsIds | null> {
    const result = await this.db.query.tagsTable.findFirst({
      where: {
        id: tagId,
        authorId,
      },
      with: {
        docsToTags: {
          orderBy: { createdAt: "desc" },
          columns: {},
          with: {
            doc: { columns: { id: true } },
          },
        },
      },
    });
    if (!result) return null;
    const { docsToTags, ...rest } = result;
    const ids = result.docsToTags
      .map((dt) => dt.doc)
      .filter((doc) => doc !== null)
      .map((doc) => doc.id);
    return {
      ...rest,
      docIds: ids
    };
  }

  async findWithDocs(
    authorId: string,
    id: string,
  ): Promise<TagWithDocs | null> {
    const tag = await this.db.query.tagsTable.findFirst({
      where: {
        id,
        authorId,
      },
      with: {
        docsToTags: {
          orderBy: { createdAt: "desc" },
          columns: {},
          with: {
            doc: { columns: { content: false } },
          },
        },
      },
    });
    if (!tag) return null;
    const { docsToTags, ...rest } = tag;

    return {
      ...rest,
      docs: docsToTags.map((dt) => dt.doc).filter((doc) => doc !== null),
    };
  }

  async destroy(authorId: string, id: string): Promise<Tag | null> {
    const [tag] = await this.db
      .delete(tagsTable)
      .where(and(eq(tagsTable.authorId, authorId), eq(tagsTable.id, id)))
      .returning();
    return tag ?? null;
  }
}
