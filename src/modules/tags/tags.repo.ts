import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db as defaultDb, DBOrTx } from "../../db/drizzle";
import { tagsTable } from "../../db/schema";
import { TagInput, Tag, TagWithDocs } from "./tags.schema";


export interface TagsRepo {
  find(authorId: string, id: string): Promise<Tag | null>;
  createMany(input: TagInput[]): Promise<Tag[]>;
  readWithDocs(authorId: string, id: string): Promise<TagWithDocs | null>;
  delete(authorId: string, id: string): Promise<Tag | null>;
}

export class TagsRepository {
  constructor(private db: DBOrTx = defaultDb) {}

  async find(authorId: string, id: string): Promise<Tag | null> {
    const tag = await this.db.query.tagsTable.findFirst({
      where: { authorId, id },
    });
    return tag ?? null;
  }

  async createMany(input: TagInput[]): Promise<Tag[]> {
    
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
  async readWithDocs(
    authorId: string,
    id: string,
  ): Promise<TagWithDocs | null> {
    const tagWithDocs = await this.db.query.tagsTable.findFirst({
      where: {
        id,
        authorId,
      },
      with: { docs: true },
    });
    return tagWithDocs ?? null;
  }

  async delete(authorId: string, id: string): Promise<Tag | null> {
    const [tag] = await this.db
      .delete(tagsTable)
      .where(and(eq(tagsTable.authorId, authorId), eq(tagsTable.id, id)))
      .returning();
    return tag ?? null;
  }
}
