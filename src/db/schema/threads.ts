import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from './users'
import { groupsTable} from './groups'
import { groupDocsTable, groupDocPartsTable} from './group-docs'


export const groupAdminsThreadsTable = p.pgTable("group_admins_threads", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  groupId: p.uuid().references(() => groupsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  authorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  message: p.text().notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow(),
}, t => [
  p.index().on(t.groupId, t.createdAt.desc()),
])

export const groupDocsThreadsTable = p.pgTable("group_docs_threads", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  groupDocId: p.uuid().references(() => groupDocsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  memberId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  message: p.text().notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow(),
}, t => [
  p.index().on(t.groupDocId, t.createdAt.desc()),
])

export const groupDocPartCommentsTable = p.pgTable("group_doc_part_comments", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  docPartId: p.uuid().references(() => groupDocPartsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  memberId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  message: p.text().notNull(),
  createdAt: p.timestamp({ withTimezone: true }).defaultNow(),
}, t => [
  p.index().on(t.docPartId, t.createdAt.desc())
])