import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps} from "./helpers/timestamps"
import { usersTable } from "./users";

export const userKdfTable = p.pgTable("user_kdf", {
  userId: p.uuid().primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  kdfSalt: p.varchar({ length: 24 }).notNull(),        // Base64 of 16 bytes
  kdfVersion: p.integer().notNull().default(1),        // maps to Argon2id opslimit and memlimit
  ...timestamps,
});

// Created once, on first login (key setup)
export const userKeysTable = p.pgTable("user_keys", {
  userId: p.uuid().primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  boxPub: p.varchar({ length: 44 }).notNull(),         // Base64 of 32 bytes
  signPub: p.varchar({ length: 44 }).notNull(),        // Base64 of 32 bytes
  encAccountKey: p.varchar({ length: 64 }).notNull(),  //  crypto_secretBox_easy 
  accountKeyNonce: p.varchar({ length: 32 }).notNull(),   // Base64 of 24 bytes
  encAccountKeyRec : p.varchar({length: 64}),
  accountKeyNonceRec: p.varchar({ length: 32 }),
  encBoxPriv: p.varchar({ length: 64 }).notNull(),     // AES-GCM(accountKey): 32 + 16 tag = 48 bytes
  boxPrivIv: p.varchar({ length: 16 }).notNull(),      // Base64 of 12 bytes
  encSignPriv: p.varchar({ length: 108 }).notNull(),   // AES-GCM(accountKey): 64 + 16 tag = 80 bytes
  signPrivIv: p.varchar({ length: 16 }).notNull(),     // Base64 of 12 bytes
  ...timestamps,
});