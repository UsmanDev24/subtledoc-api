import * as p from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";
import { timestamps } from "./helpers/timestamps";
import { usersTable } from "./users";

export const activityLogTable = p.pgTable(
  "activity_logs",
  {
    id: p.serial().primaryKey(),
    itemId: p.uuid().notNull(),
    actorId: p.uuid().references(() => usersTable.id, { onDelete: "cascade", onUpdate: "cascade", }).notNull(),
    itemType: p.varchar().notNull(), // itemType will the the table name of item in sql
    message: p.varchar().notNull(),
    ...timestamps,
  },
  (t) => [
    p.index().on(t.itemId, t.itemType, t.createdAt.desc()),
  ],
);

/*
  Here is streatgy for showing red dot on unread items (changes can happen later):

  1. This will store user lastRead time of any item, may be frontend send a signal
    and we update the timestamp.
        ** 
          The item type is important here, if we want to store last read of
          GroupNotePartComment the itemtype would be "group_note_part_comments"
          and the itemId would be "notePartId"
        **
  2. when any activty occur in child we will update the timestamp on all parents
    using drizzle transections.

  3. In The lastReadTable , the parent item lastReadAt only be updated if 
    its all child lastReadAt is greater than or equal to parent.

  4. When user open dashbord, the backend will check the lastread table of items
    which frontend ask and compare with lastActivityAt.

  5. For high priority items we can check the more details, may be save that 
    in urgetNotification Table or simply leave it for later.
 */
export const userlastReadTable = p.pgTable("user_last_read", {
  userId: p.uuid().references(() => usersTable.id, { onDelete: "cascade" }).notNull(),
  itemId: p.uuid().notNull(),
  itemType: p.varchar().notNull(),
  highPriority: p.boolean().default(false),
  lastReadAt: p.timestamp({ withTimezone: true, mode: "date" }).defaultNow()
}, t => [
  p.primaryKey({ name: "last_read_id", columns: [t.userId, t.itemId, t.itemType] }),
  p.index().on(t.userId).where(eq(t.highPriority, true))
])

export const userUrgentNotifyTable = p.pgTable("user_urgent_notifications", {
  userId: p.uuid().references(() => usersTable.id, { onDelete: "cascade" }).primaryKey().notNull(),
  type: p.varchar(),
  message: p.varchar(),
  itemId: p.uuid()
})