import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps} from "./helpers/timestamps"
import { usersTable } from "./users";

// Created once, on first login (key setup)
export const userKeysTable = p.pgTable("user_keys", {
  userId: p.uuid().primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  boxPub: p.varchar({ length: 44 }).notNull(),         // Base64 of 32 bytes
  signPub: p.varchar({ length: 44 }).notNull(),        // Base64 of 32 bytes
  encAccountKey: p.varchar({ length: 64 }).notNull(),  //  AES-GCM(datakek), Base64 of 48 bytes
  accountKeyIv: p.varchar({ length: 16 }).notNull(),   
  encAccountKeyRec : p.varchar({length: 64}),         // AES-GCM(recoverykey)
  accountKeyIvRec: p.varchar({ length: 16 }),
  encBoxPriv: p.varchar({ length: 64 }).notNull(),     // AES-GCM(accountKey): 32 + 16 tag = 48 bytes, 
  boxPrivIv: p.varchar({ length: 16 }).notNull(),      // Base64 of 12 bytes
  encSignPriv: p.varchar({ length: 108 }).notNull(),   // AES-GCM(accountKey): 64 + 16 tag = 80 bytes
  signPrivIv: p.varchar({ length: 16 }).notNull(),     // Base64 of 12 bytes
  ...timestamps,
});