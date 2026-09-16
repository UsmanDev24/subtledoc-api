import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable} from './users'
import { docsTable } from "./private-docs"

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


