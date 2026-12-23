import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./users";
import { docsTable } from "./private-docs";
import { byteaBase64 } from "./helpers/custom-types";

export const filesTable = p.pgTable("files", {
  id: p
    .uuid()
    .primaryKey()
    .default(sql`uuidv7()`),
  size: p.integer().notNull(), // File size in Bytes
  metadata: byteaBase64().notNull(),
  metadata_nonce: p.varchar({ length: 32 }).notNull(), // all nonce are Base64
  object_nonce: p.varchar({ length: 32 }).notNull(),
  objectId: p.varchar().unique().notNull(),
  key: p.varchar({ length: 108 }).notNull(), // Sealed (encrypted) fileKey Base64
  ownerId: p
    .uuid()
    .references(() => usersTable.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    })
    .notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export const filesToDocsTable = p.pgTable(
  "files_to_docs",
  {
    docId: p
      .uuid()
      .references(() => docsTable.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      })
      .notNull(),
    fileId: p
      .uuid()
      .references(() => filesTable.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      })
      .notNull(),
    createdAt: p.timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    p.primaryKey({ name: "files_to_docs_id", columns: [t.docId, t.fileId] }),
    p.index().on(t.fileId, t.createdAt.desc()),
  ],
);
