import {
  createSelectSchema,
  createInsertSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";

import { tagsTable, docsToTagsTable } from "../../db/schema";
// client must send a id while creating new tag
// This is becaues during updated doc when client send tags, new tags will be created
export const tagInsertSechema = createInsertSchema(tagsTable, {
  authorId: v.pipe(v.string()),
});

export const tagUpdateSchema = createUpdateSchema(tagsTable, {
  authorId: v.pipe(v.string()),
  id: v.pipe(v.string()),
  name: v.pipe(v.string())
})
export const tagParamSchema = v.object({
  tagId: v.pipe(v.string(), v.uuid())
})

export type TagUpdateInput = v.InferInput< typeof tagUpdateSchema>
export type TagInput = v.InferInput<typeof tagInsertSechema>;
export type Tag = {
  id: string;
  name: string;
  authorId: string;
};
export type TagWithDocs = {
  authorId: string;
  docs: {
    authorId: string;
    content: string;
    createdAt: Date;
    id: string;
    remark: string | null;
    title: string | null;
    updatedAt: Date;
  }[];
  id: string;
  name: string;
};
