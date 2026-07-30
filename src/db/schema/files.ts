import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable} from './users'
import { docsTable } from "./private-docs"
import { groupsTable} from './groups'
import { groupDocsTable } from './group-docs'

export const docFilesTable = p.pgTable("docs_files", {
  id : p.uuid().primaryKey().default(sql`uuidv7()`),
  type: p.varchar().notNull(),
  name: p.varchar(),
  size: p.integer().notNull(),
  remark: p.varchar(),
  docId: p.uuid().references(() => docsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  ownerId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  mediaKey: p.uuid().unique(),
  createdAt: p.timestamp({withTimezone: true}).defaultNow(),
}, t => [
  p.index().on(t.ownerId, t.docId)
])

export const groupFilesTable = p.pgTable("group_files", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  type: p.varchar().notNull(),
  name: p.varchar(),
  size: p.integer().notNull(),
  remark: p.varchar(),
  groupId: p.uuid().references(() => groupsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  ownerId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  mediaKey: p.uuid().unique(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow(),
}, t => [
  p.index().on(t.groupId, t.ownerId),
])

export const groupDocFilesTable = p.pgTable("group_doc_files", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  type: p.varchar().notNull(),
  name: p.varchar(),
  size: p.integer().notNull(),
  remark: p.varchar(),
  groupDocId: p.uuid().references(() => groupDocsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  ownerId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  mediaKey: p.uuid().unique(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow(),
}, t => [
  p.index().on(t.groupDocId, t.ownerId)
])
