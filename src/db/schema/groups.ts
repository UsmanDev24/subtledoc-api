import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./helpers/timestamps";
import { usersTable } from './users'

// A User can create many groups, when a User create Group after creating Group
// new row will be add by app logic in "usersToGroupTable" which will link that User to Group
// and set admin:true.

export const groupsTable = p.pgTable("groups", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  name: p.varchar().notNull(),
  ownerId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade" }).notNull(),
  joinId: p.uuid().defaultRandom().unique(),
  approveFirst: p.boolean().default(true), // Default: Owner will Approve incomming members
  maxMembers: p.integer().default(7),
  lastActivityAt: p.timestamp({ withTimezone: true, mode: "date" }).defaultNow(),
  ...timestamps
}, t => [
  p.unique().on(t.ownerId, t.name),
])


export const usersToGroupsTable = p.pgTable("users_to_groups", {
  groupId: p.uuid().references(() => groupsTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  memberId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
  role: p.varchar().default("r").notNull(), // "r" mean reader and "rw" mean reader-writer
  approved: p.boolean().default(false),
  admin: p.boolean().default(false),
  ...timestamps,
}, t => [
  p.primaryKey({ name: "users_to_groups_id", columns: [t.groupId, t.memberId] }),
  p.index().on(t.memberId)
])

