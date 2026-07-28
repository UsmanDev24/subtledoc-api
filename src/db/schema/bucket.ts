 import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import  {usersTable} from './users'

export const usersStorageTable = p.pgTable("users_storage", {
  userId: p.uuid().references(() => usersTable.id , {onDelete: "cascade", onUpdate: "cascade"}).primaryKey(),
  bytes_used: p.integer().default(0)
})

export const globalUsageTable = p.pgTable("global_usage", {
  id: p.varchar().primaryKey(),
  bytes_used: p.integer().default(0)
})