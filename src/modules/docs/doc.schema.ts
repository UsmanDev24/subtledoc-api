import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from "drizzle-orm/valibot";
import * as v from "valibot";

import { docFilesTable, docsSnapsTable, docsTable } from "../../db/schema";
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
  id: string;
  title?: string | null | undefined;
  preview?: string | null | undefined;
  remark?: string | null | undefined;
  authorId: string;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
};
export type DocWithTags = {
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
  id: string;
  title?: string | null | undefined;
  preview?: string | null | undefined;
  content: string;
  remark?: string | null | undefined;
  authorId: string;
  tags?:
    | {
        name: string;
        id?: string | undefined | null;
        authorId?: string | undefined | null;
      }[]
    | undefined
    | [];
};

// ============================================================================
// 3. DOC FILES
// ============================================================================

export const docfileSelectSchema = createSelectSchema(docFilesTable);
export type DocFile = v.InferOutput<typeof docfileSelectSchema>;

export const docfileInsertSchema = v.object({
  ...createInsertSchema(docFilesTable, {
    ownerId: v.pipe(v.string()),
    docId: v.pipe(v.string()),
  }).entries,
  file: v.pipe(v.file()),
});
export type DocFileInput = v.InferInput<typeof docfileInsertSchema>;

// ============================================================================
// 4. DOC SNAPS
// ============================================================================

export const docSnapSelectSchema = createSelectSchema(docsSnapsTable);
export type DocSnap = v.InferOutput<typeof docSnapSelectSchema>;
export type DocSnapPreview = {
  id: string;
  preview: string | null;
  remark: string | null;
  docId: string;
  authorId: string;
  createdAt: Date | null;
};

export const docSnapInsertSchema = createInsertSchema(docsSnapsTable, {
  authorId: v.pipe(v.string()),
  docId: v.pipe(v.string()),
});
export type DocSnapInput = v.InferInput<typeof docSnapInsertSchema>;

// ============================================================================
// 5. ASSETS & UPLOADS (Images & Documents)
// ============================================================================

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpg",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
] as const;

export const docImageInsertSchema = v.object({
  file: v.pipe(
    v.file(),
    v.mimeType(
      [...ALLOWED_IMAGE_MIME_TYPES],
      "Invalid image format. Allowed: PNG, JPG, WEBP, GIF, SVG.",
    ),
    v.maxSize(3 * 1024 * 1024, "Image must be under 3 MB."),
  ),
  remark: v.optional(v.string()),
});

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  // PDF
  "application/pdf",

  // Plain Text & Structured Data
  "text/plain",
  "text/xml",
  "application/xml",
  "text/csv",
  "application/json",

  // MS Word (.doc, .docx)
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",

  // MS Excel (.xls, .xlsx)
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

  // MS PowerPoint (.ppt, .pptx)
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",

  // Archives / Fallback
  "application/zip",
  "application/x-zip-compressed",
] as const;

export const docDocumentInsertSchema = v.object({
  file: v.pipe(
    v.file(),
    v.mimeType(
      [...ALLOWED_DOCUMENT_MIME_TYPES],
      "Invalid document format. Allowed: PDF, TXT, XML, Office files, CSV, JSON, ZIP.",
    ),
    v.maxSize(20 * 1024 * 1024, "Document must be under 20 MB."),
  ),
  remark: v.optional(v.string()),
});

export const docIdParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});

export const docFileParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
  fileKey: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});

export const docSnapParamSchema = v.object({
  docId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
  snapId: v.pipe(v.string(), v.uuid("Shoud Be Valid UUID")),
});

export const docPatchQuerySchema = v.object({
  withTags: v.optional(v.pipe(v.string(), v.toBoolean())),
  backup: v.optional(v.pipe(v.string(), v.toBoolean())),
});
