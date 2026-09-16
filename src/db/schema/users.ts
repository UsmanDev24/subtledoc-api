import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps} from "./helpers/timestamps"

export const usersTable = p.pgTable("users", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  username: p.varchar().unique(),
  displayUsername: p.varchar(),
  usernamekey: p.integer().unique(),
  kdfSalt: p.varchar().notNull(),
  verified: p.boolean().default(false),
  fullName: p.varchar(),
  firstName: p.varchar(),
  lastName: p.varchar(),
  image: p.varchar(),
  avatarKey: p.varchar(),
  avatarUrl: p.varchar(),
  deletedAt: p.timestamp({withTimezone: true}),
  email: p.varchar().unique(),
  twoFactorEnabled: p.boolean().default(false),
  ...timestamps
});

export const userKeysTable = p.pgTable("user_keys", {
  userId: p.uuid().primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  boxPub: p.varchar({ length: 64 }).notNull(),          // Hex Curve25519 Public Key
  signPub: p.varchar({ length: 64 }),                   // Hex Ed25519 Public Key
  kdfSalt: p.varchar({ length: 32 }).notNull(),         // Hex Salt for Argon2id KDF
  encryptedBoxPriv: p.text().notNull(),                 // Encrypted boxPriv payload
  boxPrivNonce: p.varchar({ length: 48 }).notNull(),    // 24-byte Hex Nonce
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
    issuer: p.text("issuer").notNull(),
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
    p.uniqueIndex("accounts_issuer_accountId_uidx").on(
      table.issuer,
      table.accountId,
    ),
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