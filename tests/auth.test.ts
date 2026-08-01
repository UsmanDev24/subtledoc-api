import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils,  emailOTP } from "better-auth/plugins";
import { db } from "../src/db/drizzle";
import * as schema from "../src/db/schema/index";
import { test, expect, beforeAll, afterAll } from "bun:test";

beforeAll(async () => {
  await db.delete(schema.usersTable);
});
afterAll(async () => {
  await db.delete(schema.usersTable);
});

const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    camelCase: true,
    //debugLogs: process.env.NODE_ENV === "production" ? false : true,
    transaction: true,
    usePlural: true,
    schema: {
      ...schema,
      users: schema.usersTable,
      sessions: schema.sessionsTable,
      accounts: schema.accountsTable,
      verifications: schema.verificationsTable,
    },
  }),
  user: {
    fields: {
      name: "fullName",
      emailVerified: "verified",
      image: "avatarUrl",
    },
    additionalFields: {
      firstName: {
        type: "string",
        input: true,
        fieldName: "firstName",
        returned: true,
        required: false,
      },
      lastName: {
        type: "string",
        input: true,
        fieldName: "lastName",
        returned: true,
        required: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 7 * 24 * 60 * 60, // 7 days cache duration
      strategy: "jwt", // can be "jwt" or "compact"
    },
  },
  advanced: {
    cookiePrefix: process.env.APP_NAME!,
    database: {
      generateId: false,
    },
  },

  appName: process.env.APP_NAME!,
  basePath: "/api/v1/auth",
  emailVerification: {
    sendVerificationEmail: async ({ user, url, token }, request) => {},
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },
  plugins: [
    testUtils({
      captureOTP: true,
    }),
    emailOTP({
      overrideDefaultEmailVerification: true,
      changeEmail: {
        enabled: true,
      },
      sendVerificationOTP: async ({ email, otp, type }) => {},
    }),
  ],

  logger: {
    disabled: process.env.NODE_ENV === "production" ? true : false,
    disableColors: false,
    level: "warn",
    log: (level, message, ...args) => {
      // Custom logging implementation
      console.log(`[${level}] ${message}`, ...args);
    },
  },
});

const ctx = await auth.$context;
const authTest = ctx.test;

let savedUser: {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  email: string;
  emailVerified: boolean;
  name: string;
  image?: string | null | undefined;
};

test("should create user", async () => {
  const user = authTest.createUser({
    id: undefined,
    email: "user@example.com",
    emailVerified: false,
  });
  savedUser = await authTest.saveUser({ ...user });
  console.log(savedUser);
  expect(savedUser).toBeObject();
});

test("should capture OTP", async () => {
  await auth.api.sendVerificationOTP({
    body: { email: "user@example.com", type: "sign-in" },
  });

  const otp = authTest.getOTP ? authTest.getOTP("user@example.com") : undefined;
  expect(otp).toBeDefined();
});

test("should login test user", async () => {
  const { session, user, headers, cookies, token } = await authTest.login({
    userId: savedUser.id,
  });
  expect(session).toBeObject();
  expect(user).toBeObject();
  expect(cookies).toBeArray();
});

test("should get headers, session", async () => {
  const headers = await authTest.getAuthHeaders({ userId: savedUser.id });
  // Use with auth API
  const session = await auth.api.getSession({ headers });

  expect(session).toBeTypeOf("object");
});

test("should delete test user", async () => {
  await authTest.deleteUser(savedUser.id);
});
