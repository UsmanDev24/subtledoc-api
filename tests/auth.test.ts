import { betterAuth } from "better-auth/minimal";
import { authOptions } from '../src/utils/auth'
import { testUtils } from "better-auth/plugins"
import { test, expect } from "bun:test";
const auth = betterAuth({
  ...authOptions,
  plugins: [
    testUtils()
  ]
})

const ctx = await auth.$context;
const authTest = ctx.test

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
  const user = authTest.createUser({ id: undefined });
  savedUser = await authTest.saveUser({ ...user });
  console.log(savedUser);
  expect(savedUser).toBeObject();
});

test("should login test user", async () => {
  const { session, user, headers, cookies, token } = await authTest.login({
    userId: savedUser.id,
  })
  expect(session).toBeObject()
  expect(user).toBeObject()
  expect(cookies).toBeArray()
});

test("should get headers, session", async () => {
  const headers = await authTest.getAuthHeaders({ userId: savedUser.id });
  // Use with auth API
  const session = await auth.api.getSession({ headers });
  
  
  expect(session).toBeTypeOf("object")
});

test("should delete test user", async () => {
  await authTest.deleteUser(savedUser.id);
});
