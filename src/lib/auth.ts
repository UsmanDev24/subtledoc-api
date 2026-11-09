import { betterAuth } from "better-auth/minimal";
import { emailOTP, twoFactor, username, captcha } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { db } from "../db/drizzle";
import * as schema from "../db/schema/index";
import { sendEmail } from "./brevo-client";
import { handlePostSignupAvatar } from "../modules/users/user-avatar.service";
const isTest = process.env.NODE_ENV === "test"

const captchaPlugin = captcha({
  provider: "cloudflare-turnstile",
  secretKey: process.env.TURNSTILE_SECRET_KEY!,
});

const twoFactorPlugin = twoFactor({
  issuer: process.env.APP_NAME!,
  backupCodeOptions: {
    storeBackupCodes: "encrypted",
  },
  otpOptions: {
    storeOTP: "encrypted",
    sendOTP: async ({ user, otp }) => {
      void sendEmail({
        to: { email: user.email, recipientName: user.name },
        type: "2FA",
        otpCode: otp,
      });
    },
  },
  totpOptions: {
    period: 60,
  },
});

const usernamePlugin = username({
  usernameValidator: (value) => {
    if (value.toLowerCase() === "admin") return false;
    return /^[a-zA-Z0-9_-]+$/.test(value);
  },
});

const emailOTPPlugin = emailOTP({
  changeEmail: {
    enabled: true,
    verifyCurrentEmail: true,
  },
  otpLength: 6,
  expiresIn: 600,
  storeOTP: "encrypted",
  sendVerificationOTP: async ({ email, otp, type }) => {
    void sendEmail({
      to: { email, recipientName: email },
      type,
      otpCode: otp,
    });
  },
  sendVerificationOnSignUp: process.env.EMAIL_VERIFICATION === "true",
  disableSignUp: true,
});


export const auth = betterAuth({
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
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "email-password"],
    },
  },
  user: {
    deleteUser: {
      enabled: true,
    },
    additionalFields: {
      kdfSalt: {
        type: "string",
        returned: false,
        input: true,
        fieldName: "kdfSalt",
      },
      kdfVersion: {
        type: "number",
        returned: false,
        input: true,
        fieldName: "kdfVersion",
      },
      avatarUrl: {
        type: "string",
        required: false,
        returned: true,
        input: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 7 * 24 * 60 * 60, // 7 days cache duration
      strategy: "jwe", // can be "jwt" or "compact",
    },
  },
  advanced: {
    cookiePrefix: process.env.APP_NAME!,
    crossSubDomainCookies: {
      enabled: true,
    },
    database: {
      generateId: false,
    },
    backgroundTasks: {
      handler: (promise) => {
        promise.catch((error) => {
          console.error("Background task failed:", error);
        });
      },
    },
  },
  databaseHooks: {
    account: {
      create: {
        after: async (data, ctx) => {
          if (data.providerId === "google") {
            ctx?.context.runInBackgroundOrAwait(
              handlePostSignupAvatar(data.userId),
            );
          }
        },
      },
    },
  },

  appName: process.env.APP_NAME!,
  basePath: "/api/v1/auth",
  //baseURL: { }

  emailAndPassword: {
    enabled: true,
    requireEmailVerification:
      process.env.EMAIL_VERIFICATION === "true" ? true : false,
    autoSignIn: true
  },
  emailVerification: {
    autoSignInAfterVerification: true, // sign in once verified
  },
  plugins: [
    ...(isTest ? [] : [captchaPlugin]),
    twoFactorPlugin,
    usernamePlugin,
    emailOTPPlugin,
  ],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      redirectURI: process.env.GOOGLE_CALLBACK_URL!,
    },
  },
  trustedOrigins: process.env.CORS_ORIGINS!.split(","),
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
