import { test, expect, } from "bun:test";
import app from "../../src/app";


let COOKIES: string;
let USER: {
  username: string;
  email: string;
  id: string;
};

test("Create new user", async () => {
  const res = await app.request("/api/v1/auth/sign-up/email", {
    method: "POST",
    body: JSON.stringify({
      name: "John Doe", // required
      email: "john.doe@example.com", // required
      password: "password1234", // required
      image: "https://example.com/image.png",
      firstName: "John",
      lastName: "Doe",
      username: "John-Doe",
    }),
    headers: {
      "Content-Type": "application/json",
    },
  });

  COOKIES = res.headers.getSetCookie().join(";");
  expect(res.headers.getSetCookie()).toHaveLength(2);
});

test("Get user data", async () => {
  const res = await app.request("/", {
    headers: {
      Cookie: COOKIES,
    },
  });
  const sessiondata: {
    user: {
      username: string;
      email: string;
      id: string;
    };
  } = JSON.parse(await res.text());
  USER = sessiondata.user;
  expect(USER.username).toBeString();
});

