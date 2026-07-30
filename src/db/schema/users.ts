import * as p from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps} from "./helpers/timestamps"
export const usersTable = p.pgTable("users", {
  id: p.uuid().primaryKey().default(sql`uuidv7()`),
  userName: p.varchar().unique(),
  userNamekey: p.integer().unique(),
  verified: p.boolean().default(false),
  fullName: p.varchar(),
  firstName: p.varchar(),
  lastName: p.varchar(),
  avatarUrl: p.varchar(),
  deletedAt: p.timestamp({withTimezone: true}),
  verification_code: p.integer(),
  vcode_createdAt: p.timestamp({withTimezone: true}),
  unverified_email: p.varchar(),
  email: p.varchar().unique(),
  createdAt: p.timestamp().defaultNow().notNull(),
  updatedAt: p.timestamp()
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const sessionsTable = p.pgTable(
  "sessions",
  {
    id: p.uuid("id").defaultRandom().primaryKey(),
    expiresAt: p.timestamp("expiresAt").notNull(),
    token: p.text("token").notNull().unique(),
    createdAt: p.timestamp("createdAt").defaultNow().notNull(),
    updatedAt: p.timestamp("updatedAt")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: p.text("ipAddress"),
    userAgent: p.text("userAgent"),
    userId: p.uuid("userId")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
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
    accountId: p.text("accountId").notNull(),
    providerId: p.text("providerId").notNull(),
    userId: p.uuid("userId")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    accessToken: p.text("accessToken"),
    refreshToken: p.text("refreshToken"),
    idToken: p.text("idToken"),
    accessTokenExpiresAt: p.timestamp("accessTokenExpiresAt"),
    refreshTokenExpiresAt: p.timestamp("refreshTokenExpiresAt"),
    scope: p.text("scope"),
    password: p.text("password"),
    createdAt: p.timestamp("createdAt").defaultNow().notNull(),
    updatedAt: p.timestamp("updatedAt")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    p.index("accounts_userId_idx").on(table.userId)

  ],
);

export const verificationsTable = p.pgTable(
  "verifications",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    identifier: p.text("identifier").notNull(),
    value: p.text("value").notNull(),
    expiresAt: p.timestamp("expiresAt").notNull(),
    createdAt: p.timestamp("createdAt").defaultNow().notNull(),
    updatedAt: p.timestamp("updatedAt")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [p.index("verifications_identifier_idx").on(table.identifier)],
);

