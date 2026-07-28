import { groupsTable, usersToGroupsTable } from './groups';
import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./helpers/timestamps";
import { usersTable } from './users';

// A groupDoc Can have only one "admin", while group as a whole can have many "admin"
export const groupDocsTable = p.pgTable("group_docs", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  groupId: p.uuid().references(() => groupsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  adminId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  title: p.varchar().notNull(),
  remark: p.varchar(),
  lock: p.boolean().default(false),
  lastActivityAt: p.timestamp({ withTimezone: true, mode: "date" }).defaultNow(),
  ...timestamps,
}, t => [
  p.index().on(t.groupId, t.adminId),
  p.index().on(t.groupId, t.createdAt.desc())
])

// These docs_parts will make a groupDoc

export const groupDocPartsTable = p.pgTable("group_doc_parts", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  groupDocId: p.uuid().references(() => groupDocsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  editedBy: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  content: p.text(),
  remark: p.varchar(),
  position: p.integer().notNull(),
  lock: p.boolean().default(true),       // This Lock is set by "doc_parts" author which many not me "admin" so that only part author will able to edit the doc.
  adminLock: p.boolean().default(false), // When this is True , no one will be able to edit doc even "author"
  lastActivityAt: p.timestamp({ withTimezone: true, mode: "date" }).defaultNow(),
  ...timestamps
}, t => [
  p.index().on(t.groupDocId, t.authorId),
  p.index().on(t.groupDocId, t.createdAt.desc())
])


export const groupDocPartSnapsTable = p.pgTable("group_doc_part_snaps", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  parentId: p.uuid().references(() => groupDocPartsTable.id, { onDelete: "cascade", onUpdate: "cascade" }).notNull(),
  editedBy: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  content: p.text(),
  remark: p.varchar(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow()
}, t => [
  p.index().on(t.parentId, t.id.desc())
])
