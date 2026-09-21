import { betterAuth } from "better-auth/minimal";
import { emailOTP, twoFactor, username } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { db } from "../db/drizzle";
import * as schema from "../db/schema/index";
import { sendEmail } from "./brevo-client";
import { handlePostSignupAvatar } from "../modules/users/user-avatar.service";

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
    fields: {
      name: "fullName",
      emailVerified: "verified",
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
      kdfSalt: {
        type: "string",
        required: false,
        returned: false,
        input: true,
        fieldName: "kdfSalt"
      }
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
            ctx?.context.runInBackgroundOrAwait(handlePostSignupAvatar(data.userId));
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
    requireEmailVerification: process.env.EMAIL_VERIFICATION ==="true" ? true : false
  },
  plugins: [
    twoFactor({
      allowPasswordless: true,
      issuer: process.env.APP_NAME!,
      backupCodeOptions: {
        storeBackupCodes: "encrypted",
      },
      otpOptions: {
        storeOTP: "encrypted",
        sendOTP: async ({ user, otp }, ctx) => {
          void sendEmail({
            to: {
              email: user.email,
              recipientName: user.name,
            },
            type: "2FA",
            otpCode: otp,
          });
        },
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
      changeEmail: {
        enabled: true,
        verifyCurrentEmail: true,
      },
      otpLength: 6,
      expiresIn: 600,
      storeOTP: "encrypted",
      sendVerificationOTP: async ({ email, otp, type }) => {
        void sendEmail({
          to: {
            email: email,
            recipientName: email,
          },
          type: type,
          otpCode: otp,
        });
      },
      sendVerificationOnSignUp: process.env.EMAIL_VERIFICATION ==="true" ? true : false,
    }),
  ],
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      redirectURI: process.env.GOOGLE_CALLBACK_URL!,
      mapProfileToUser: (profile) => {
        return {
          firstName: profile.given_name,
          lastName: profile.family_name,
          fullName: profile.given_name + " " + profile.family_name,
        };
      },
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
