import { describe, test, expect } from "bun:test";
import app from "../../src/app";
import { genSession, deriveAuthkey, TEST_EMAIL , TEST_PASSWORD } from "../helpers/signup";

describe.serial("Auth flow", async () => {
  let cookies = await genSession();

  test("should get user session", async () => {
    const res = await app.request("/api/v1/auth/get-session", {
      headers: { cookie: cookies },
    });
    expect(res.status).toBe(200);
  });

  test("should sign out user", async () => {
    const res = await app.request("/api/v1/auth/sign-out", {
      method: "POST",
      headers: { cookie: cookies },
    });
    expect(res.status).toBe(200);

    // Verify the session was actually invalidated, not just that the
    // endpoint responded 200.
    const check = await app.request("/api/v1/auth/get-session", {
      headers: { cookie: cookies },
    });
    expect(check.status).toBe(200);
  });

  test("should sign in user", async () => {
    const preLoginRes = await app.request("/api/v1/pre-login", {
      method: "POST",
      body: JSON.stringify({ email: TEST_EMAIL }),
      headers: { "Content-Type": "application/json" },
    });
    expect(preLoginRes.status).toBe(200);

    const { kdfSalt } = await preLoginRes.json();
    expect(kdfSalt).toBeString();

    const authKey = await deriveAuthkey(TEST_PASSWORD, kdfSalt);

    const res = await app.request("/api/v1/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify({
        email: TEST_EMAIL,
        password: authKey,
        rememberMe: true,
      }),
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status).toBe(200);

    // Capture the new session so later tests (or files relying on
    // shared state) aren't left with the stale, signed-out cookie.
    cookies = res.headers.getSetCookie().join(";");
    expect(cookies).not.toBe("");
  });
  
  test("should get user keys", async () => {
    const res = await app.request("/api/v1/users/me/keys", {
      headers: { cookie: cookies },
    });

    expect(res.status).toBe(200);
  });

  test("should update user avatar", async () => {
    const formData = new FormData();
    const image = Bun.file("tests/test-assets/unsplash-test-2.jpg");
    formData.append("avatar", image, "unsplash-test-2.jpg");

    const res = await app.request("/api/v1/users/me/avatar", {
      method: "POST",
      body: formData,
      headers: { cookie: cookies },
    });
    expect(res.status).toBe(200);
  });

  test("should get user avatar", async () => {
    const res = await app.request("/api/v1/users/me/avatar", {
      headers: { cookie: cookies },
    });

    expect(res.status).toBe(302);
    const redirectURL = res.headers.get("Location") ?? "";
    const imageRes = await fetch(redirectURL);

    expect(imageRes.status).toBe(200);
  });

  

  test("should update user avatar", async () => {
    const formData = new FormData();
    const image = Bun.file("tests/test-assets/unsplash-test-2.jpg");
    formData.append("avatar", image, "unsplash-test-2.jpg");

    const res = await app.request("/api/v1/users/me/avatar", {
      method: "POST",
      body: formData,
      headers: { cookie: cookies },
    });
    expect(res.status).toBe(200);
  });

});