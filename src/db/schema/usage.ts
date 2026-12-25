import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./users";

export const userUsageTable = p.pgTable("user_usage", {
  userId: p
    .uuid()
    .references(() => usersTable.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    })
    .primaryKey(),
  bucketBytesUsed: p.bigint({ mode: "number" }).default(0).notNull(),
  updatedAt: p
    .timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdateFn(() => new Date())
    .notNull(),
});

export const globalUsageTable = p.pgTable(
  "global_usage",
  {
    id: p.integer().default(1).primaryKey(),
    bucketBytesUsed: p.bigint({ mode: "number" }).default(0).notNull(),
    updatedAt: p
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => new Date())
      .notNull(),
  },
  (table) => [p.check("global_usage_singleton_id", sql`${table.id} = 1`)],
);
