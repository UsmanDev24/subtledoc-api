import { betterAuth, BetterAuthOptions } from "better-auth/minimal";
import { emailOTP } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/drizzle";
import * as schema from "../db/schema/index";
import { generateHtml, sendEmail } from "./brevo-client";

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
      strategy: "jwe", // can be "jwt" or "compact",
    }
  },
  advanced: {
    cookiePrefix: " ",
    database: {
      generateId: false,
    },
  },
  

  appName: process.env.APP_NAME!,
  basePath: "/api/v1/auth",
  emailVerification: {
    sendVerificationEmail: async ({ user, url, token }, request) => {
      void sendEmail({
        subject: "Account Verification",
        to: {
          email: user.email,
          name: user.name,
        },
        htmlContent: generateHtml("button", undefined, url, user.name),
      });
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },
  plugins: [
    emailOTP({
      changeEmail: {
        enabled: true,
      },
      sendVerificationOTP: async ({ email, otp, type }) => {
        void sendEmail({
          subject: "Single use OTP Code",
          to: {
            email: email,
            name: " ",
          },
          htmlContent: generateHtml(type, otp),
        });
      },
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
