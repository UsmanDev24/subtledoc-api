import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";

import { docsSnapsTable, docsTable } from "../../db/schema";
import { tagInsertSechema } from "../tags/tags.schema";

// ============================================================================
// 1. DOCS (Core Document)
// ============================================================================

export const docSelectSchema = createSelectSchema(docsTable);
export type Doc = v.InferOutput<typeof docSelectSchema>;

// authorId is mannually set to v.string() because in
// default it check the string to uuid, but we does not
// need to check the autherId uuid because we will pass it
// mannually in routes as data.authorId = c.get("user").id
// we pass it manually because client can send other user authorId in json.
// So client only need to send authorId = ""

export const docInsertSchema = createInsertSchema(docsTable, {
  authorId: v.pipe(v.string()),
});
export type DocInput = v.InferInput<typeof docInsertSchema>;

export const docUpdateSchema = createUpdateSchema(docsTable, {
  authorId: v.pipe(v.string()),
  id: v.pipe(v.string()), // while updating docId is required
});
export type DocUpdateInput = v.InferInput<typeof docUpdateSchema>;

// ============================================================================
// 2. DOCS WITH TAGS
// ============================================================================

export const docWithTagsInsertSchema = v.object({
  ...docInsertSchema.entries,
  tags: v.optional(
    v.array({
      ...tagInsertSechema,
    }),
  ),
});
export type DocWithTagsInput = v.InferInput<typeof docWithTagsInsertSchema>;

export const docWithTagsUpdateSchema = v.object({
  ...docUpdateSchema.entries,
  tags: v.optional(
    v.array({
      ...tagInsertSechema,
    }),
  ),
});
export type DocWithTagsUpdateInput = v.InferInput<
  typeof docWithTagsUpdateSchema
>;


export type DocPreview = {
  createdAt: Date;
  updatedAt: Date;
  id: string;
  metadata: string;
  metadata_nonce: string;
  key: string;
  authorId: string;
};

export type DocWithTags = {
  createdAt: Date;
  updatedAt: Date;
  id: string;
  metadata: string;
  metadata_nonce: string;
  content: string;
  content_nonce: string;
  key: string;
  authorId: string;
  tags: {
    name: string;
    id: string;
    authorId: string;
  }[];
};


// ============================================================================
// 4. DOC SNAPS
// ============================================================================

export const docSnapSelectSchema = createSelectSchema(docsSnapsTable, {
  metadata: v.string(),
  content: v.string(),
});
export type DocSnap = v.InferOutput<typeof docSnapSelectSchema>;
export type DocSnapPreview = {
  id: string;
  metadata: string;
  metadata_nonce: string;
  key: string;
  docId: string;
  authorId: string;
  createdAt: Date;
};

export const docSnapInsertSchema = createInsertSchema(docsSnapsTable, {
  authorId: v.pipe(v.string()),
  docId: v.pipe(v.string()),
});
export type DocSnapInput = v.InferInput<typeof docSnapInsertSchema>;


export const docIdParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});


export const docSnapParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
  snapId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});

const booleanString = v.pipe(
  v.picklist(["true", "false"]),
  v.transform((s) => s === "true"),
);

export const docPatchQuerySchema = v.object({
  withTags: v.optional(booleanString),
  backup: v.optional(booleanString),
});
