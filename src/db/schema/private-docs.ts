import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./helpers/timestamps";
import { usersTable } from "./users";
import { byteaBase64 } from "./helpers/custom-types";

export const docsTable = p.pgTable("docs", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  metadata: byteaBase64().notNull(),
  metadata_nonce: p.varchar({ length: 32 }).notNull(), // all nonce are Base64
  content: byteaBase64().notNull(),
  content_nonce: p.varchar({ length: 32 }).notNull(),
  key: p.varchar({ length: 64 }).notNull(), // Encrypted DocKey Base64
  key_nonce: p.varchar({ length: 32 }).notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade" }).notNull(),
  ...timestamps,
}, t => [
  p.index().on(t.authorId, t.id.desc())
]);

export const docsSnapsTable = p.pgTable("docs_snaps", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  metadata: byteaBase64().notNull(),
  metadata_nonce: p.varchar({ length: 32 }).notNull(),
  content: byteaBase64().notNull(),
  content_nonce: p.varchar({ length: 32 }).notNull(),
  key: p.varchar({ length: 64 }).notNull(),
  key_nonce: p.varchar({ length: 32 }).notNull(),

  docId: p.uuid().references(() => docsTable.id, { onDelete: "cascade", onUpdate: "cascade" }).notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade" }).notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow().notNull(),
}, t => [
  p.index().on(t.docId, t.authorId, t.id.desc())
]);


export const tagsTable = p.pgTable("tags", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  name: p.varchar().notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  ...timestamps
}, t => [
  p.unique().on(t.authorId, t.name).nullsNotDistinct(),
]);

export const docsToTagsTable = p.pgTable(
  "docs_to_tags", {
  docId: p.uuid().references(() => docsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  tagId : p.uuid().references(() => tagsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow().notNull(),
},
  (t) => [
    p.primaryKey({name: "docs_to_tags_id", columns: [t.tagId, t.docId]}),
    p.index().on(t.docId, t.createdAt.asc()),
    p.index().on(t.tagId, t.createdAt.desc()),
  ],
);
