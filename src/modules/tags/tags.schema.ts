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
  name: v.pipe(v.string()),
});
export const tagParamSchema = v.object({
  tagId: v.pipe(v.string(), v.uuid()),
});
export const tagSelectSchema = createSelectSchema(tagsTable);

export type TagUpdateInput = v.InferInput<typeof tagUpdateSchema>;
export type TagInput = v.InferInput<typeof tagInsertSechema>;
export type Tag = v.InferOutput<typeof tagSelectSchema>;

export type TagWithDocs = {
  createdAt: Date;
  updatedAt: Date;
  id: string;
  name: string;
  authorId: string;
  docs: {
    createdAt: Date;
    updatedAt: Date;
    id: string;
    metadata: string;
    metadata_nonce: string;
    key: string;
    key_nonce: string;
    authorId: string;
  }[];
};
export type TagWithDocsIds = {
  createdAt: Date;
  updatedAt: Date;
  id: string;
  name: string;
  authorId: string;
  docIds: string[];
};
