// All the following table are private to User
import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./helpers/timestamps";
import { usersTable } from './users'

export const docsTable = p.pgTable("docs", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  title: p.varchar(),
  content: p.text().notNull(),
  preview: p.text(),
  remark: p.varchar(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  ...timestamps,
}, t => [
  p.index().on(t.authorId, t.id.desc())
]);

export const docsSnapsTable = p.pgTable("docs_snaps", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  content: p.text().notNull(),
  preview: p.text(),
  remark: p.varchar(),
  docId: p.uuid().references(() => docsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  createdAt: p.timestamp({withTimezone: true}).defaultNow().notNull()
}, t => [
  p.index().on(t.docId, t.authorId, t.id.desc())
])

// By using UUIDv7 for id + indexing (docId, id DESC):
// 1. save disk space and write overhead by not needing a secondary index on (docId, createdAt DESC).
// 2. avoid UUID timestamp tie-breakers, since UUIDv7 guarantees uniqueness even within the same millisecond.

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
