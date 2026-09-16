import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { testUtils, emailOTP, username, twoFactor } from "better-auth/plugins";
import { db } from "../src/db/drizzle";
import * as schema from "../src/db/schema/index";
import { test, expect, beforeAll, afterAll } from "bun:test";

beforeAll(async () => {
  await db.delete(schema.usersTable);
});
afterAll(async () => {
  await db.delete(schema.usersTable);
  await db.delete(schema.verificationsTable);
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
      twoFactors: schema.twoFactorsTable,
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
      kdfSalt: {
        type: "string",
        required: true,
        returned: true,
        input: true,
        fieldName: "kdfSalt"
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
    twoFactor({
      allowPasswordless: true,
      issuer: process.env.APP_NAME!,
      backupCodeOptions: {
        storeBackupCodes: "encrypted",
      },
      otpOptions: {
        storeOTP: "encrypted",
        sendOTP: async ({ user, otp }, ctx) => {},
      },
      totpOptions: {
        period: 60,
      },
    }),
    username({
      usernameValidator: (username) => {
        if (username.toLowerCase() === "admin") {
          return false;
        }
        return /^[a-zA-Z0-9_-]+$/.test(username);
      },
    }),
    emailOTP({
      overrideDefaultEmailVerification: true,
      changeEmail: {
        enabled: true,
      },
      storeOTP: "encrypted",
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
    password: "password1234",
    kdfSalt: "justsalt",
    username: "UsER",
  });
  savedUser = await authTest.saveUser({ ...user });

  expect(savedUser.id).toBeDefined();
  expect(savedUser.email).toBe("user@example.com");
});

test("should capture OTP", async () => {
  await auth.api.sendVerificationOTP({
    body: { email: "user@example.com", type: "sign-in" },
  });

  const otp = authTest.getOTP ? authTest.getOTP("user@example.com") : undefined;

  expect(otp).toBeDefined();
  expect(typeof otp).toBe("string");
  expect(otp?.length).toBeGreaterThan(0);
});

test("should login test user", async () => {
  const { session, user, headers, cookies } = await authTest.login({
    userId: savedUser.id,
  });
  
  const data = await auth.api.enableTwoFactor({
    body: {
      password: "password1234",
      issuer: process.env.APP_NAME!,
    },
    headers: headers,
  });

  expect(session.userId).toBe(savedUser.id);
  expect(user.id).toBe(savedUser.id);
  expect(user.email).toBe(savedUser.email);
  expect(cookies.length).toBeGreaterThan(0);
  expect(data).toHaveProperty("totpURI");
});

test("should get headers, session", async () => {
  const headers = await authTest.getAuthHeaders({ userId: savedUser.id });
  const sessionData = await auth.api.getSession({ headers });

  expect(sessionData).not.toBeNull();
  expect(sessionData?.user.id).toBe(savedUser.id);
  expect(sessionData?.session.userId).toBe(savedUser.id);
});

test("should delete test user", async () => {
  if (savedUser?.id && authTest.deleteUser) {
    await authTest.deleteUser(savedUser.id);
  }
});