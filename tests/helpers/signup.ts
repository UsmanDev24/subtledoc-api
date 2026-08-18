import app from "../../src/app";
import { db } from "../../src/db/drizzle";
import { usersTable } from "../../src/db/schema";

let COOKIES: string;

export async function signup() {
  const res = await app.request("/api/v1/auth/sign-up/email", {
    method: "POST",
    body: JSON.stringify({
      name: "Usman Ghani", // required
      email: "usman@usman-ghani.dev", // required
      password: "password1234", // required
      image: "https://example.com/image.png",
      firstName: "Usman",
      lastName: "Ghani",
      username: "UsmanDev24",
    }),
    headers: {
      "Content-Type": "application/json",
    },
  });

  return res.headers.getSetCookie().join(";");
}

export async function genSession() {
  if(COOKIES) return COOKIES
  await db.delete(usersTable)
  COOKIES = await signup()
  return COOKIES
}