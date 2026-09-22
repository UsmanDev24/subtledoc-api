import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps} from "./helpers/timestamps"

export const usersTable = p.pgTable("users", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  username: p.varchar().unique(),
  displayUsername: p.varchar(),
  email: p.varchar().unique().notNull(),
  emailVerified: p.boolean().default(false).notNull(),
  name: p.varchar().notNull(),
  image: p.varchar(),
  avatarKey: p.varchar(),
  avatarSize: p.integer(),
  avatarUrl: p.varchar(),
  deletedAt: p.timestamp({withTimezone: true}),
  kdfSalt: p.varchar(),
  twoFactorEnabled: p.boolean().default(false).notNull(),
  ...timestamps
});

export const userKeysTable = p.pgTable("user_keys", {
  userId: p.uuid().primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  usernamekey: p.integer().unique(),
  boxPub: p.varchar({ length: 44 }).notNull(),          // Base64 Curve25519 Public Key
  kdfSalt: p.varchar({ length: 24 }).notNull(),         // Base64 Salt for Argon2id KDF
  encryptedBoxPriv: p.varchar({length: 64}).notNull(),  // Base64 Encrypted boxPriv string
  boxPrivNonce: p.varchar({ length: 32 }).notNull(),    // 24-byte Base64 Nonce
  ...timestamps,
});

export const sessionsTable = p.pgTable(
  "sessions",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    expiresAt: p.timestamp().notNull(),
    token: p.text().notNull().unique(),
    ipAddress: p.text(),
    userAgent: p.text(),
    userId: p.uuid()
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    ...timestamps
  },
  (table) => [
    p.index("sessions_userId_idx").on(table.userId),
    p.index().on(table.token)
  ],
);

export const accountsTable = p.pgTable(
  "accounts",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    accountId: p.text().notNull(),
    providerId: p.text().notNull(),
    userId: p.uuid()
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    accessToken: p.text(),
    refreshToken: p.text(),
    idToken: p.text(),
    accessTokenExpiresAt: p.timestamp(),
    refreshTokenExpiresAt: p.timestamp(),
    scope: p.text(),
    password: p.text(),
    ...timestamps
  },
  (table) => [
    p.index("accounts_userId_idx").on(table.userId)

  ],
);

export const verificationsTable = p.pgTable(
  "verifications",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    identifier: p.text().notNull(),
    value: p.text().notNull(),
    expiresAt: p.timestamp().notNull(),
    ...timestamps
  },
  (table) => [p.index("verifications_identifier_idx").on(table.identifier)],
);


export const twoFactorsTable = p.pgTable(
  "twoFactors",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    secret: p.text().notNull(),
    backupCodes: p.text().notNull(),
    userId: p.uuid()
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    verified: p.boolean().default(true),
    failedVerificationCount: p.integer().default(0),
    lockedUntil: p.timestamp(),
  },
  (table) => [
    p.index("twoFactors_secret_idx").on(table.secret),
    p.index("twoFactors_userId_idx").on(table.userId),
  ],
);