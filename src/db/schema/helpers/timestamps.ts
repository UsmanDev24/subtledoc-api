import * as p from "drizzle-orm/pg-core";

export const timestamps = {
  createdAt: p.timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: p
    .timestamp({ withTimezone: true})
    .defaultNow()
    .$onUpdateFn(() => new Date())
    .notNull()
};
