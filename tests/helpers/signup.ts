import app from "../../src/app";
import { db } from "../../src/db/drizzle";
import { usersTable } from "../../src/db/schema";
import sodium from "libsodium-wrappers-sumo";


export const TEST_PASSWORD = "very-difficult-password-please-change-me";
export const TEST_EMAIL = "usman@usman-ghani.dev";

let cachedCookies: string | undefined;
let cachedPayload: Awaited<ReturnType<typeof prepareSignupPayload>> | undefined;

// Retained (NOT sent to the server, NOT zeroed like keypair.privateKey is)
// so the doc-encryption test helpers can decrypt boxPriv on demand instead
// of re-deriving it from the password on every call.
let cachedDataKek: Uint8Array | undefined;

/**
 * Derive only the auth key from a password + salt. Used on the sign-in
 * path, where the server already has the user's kek-wrapped keypair
 * stored and we just need to re-authenticate.
 */
export async function deriveAuthkey(password: string, kdfSaltBase64: string) {
  await sodium.ready;
  const salt = from_base64(kdfSaltBase64);
  const masterSecret = sodium.crypto_pwhash(
    sodium.crypto_kdf_KEYBYTES,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );

  const authKey = sodium.crypto_kdf_derive_from_key(
    32, // Subkey length
    1, // Subkey ID 1: Authentication
    "authkey_", // Context tag (8 bytes)
    masterSecret,
    "base64",
  );

  sodium.memzero(masterSecret);
  return authKey;
}

/**
 * Derive both the auth key and the data-encryption key from a password +
 * salt. Used on sign-up, where we additionally need the KEK to wrap the
 * user's private keypair before sending it to the server.
 */
export async function deriveClientKeys(
  password: string,
  kdfSaltBase64: string,
) {
  await sodium.ready;

  const salt = from_base64(kdfSaltBase64);

  // Argon2id Key Derivation -> Master Secret (32 bytes)
  const masterSecret = sodium.crypto_pwhash(
    sodium.crypto_kdf_KEYBYTES,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );

  // Subkey expansion via libsodium's native BLAKE2b KDF.
  // Context strings must be exactly 8 ASCII bytes.
  const authKey = sodium.crypto_kdf_derive_from_key(
    32,
    1, // Subkey ID 1: Authentication
    "authkey_",
    masterSecret,
    "base64",
  );

  const dataKek = sodium.crypto_kdf_derive_from_key(
    32,
    2, // Subkey ID 2: Key Encryption Key
    "datakek_",
    masterSecret,
  );

  sodium.memzero(masterSecret);

  return {
    authKey,
    dataKek, // Uint8Array, kept for immediate local crypto ops only
  };
}

/**
 * Build the full sign-up payload: derive keys, generate an identity
 * keypair, and encrypt the private key under the data KEK.
 */
export async function prepareSignupPayload(password: string) {
  await sodium.ready;

  const rawSalt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
  const kdfSalt = to_base64(rawSalt);

  const { authKey, dataKek } = await deriveClientKeys(password, kdfSalt);

  // Cached for the rest of the test run — doc-encryption helpers need this
  // to decrypt boxPriv every time they fetch /users/me/keys. Deliberately
  // NOT zeroed (unlike keypair.privateKey below), and never sent to the
  // server.
  cachedDataKek = dataKek;

  const keypair = sodium.crypto_box_keypair();

  const boxPrivNonce = sodium.randombytes_buf(
    sodium.crypto_secretbox_NONCEBYTES,
  );

  const encryptedBoxPriv = sodium.crypto_secretbox_easy(
    keypair.privateKey,
    boxPrivNonce,
    dataKek,
  );

  const payload = {
    authKey,
    kdfSalt,
    boxPub: to_base64(keypair.publicKey),
    encryptedBoxPriv: to_base64(encryptedBoxPriv),
    boxPrivNonce: to_base64(boxPrivNonce),
  };

  sodium.memzero(keypair.privateKey);

  return payload;
}

/**
 * Returns the data KEK derived during sign-up. Ensures a session has been
 * prepared first (deriving it fresh) if none exists yet.
 */
export async function getDataKek(): Promise<Uint8Array> {
  if (!cachedDataKek) {
    await getPayload(); // triggers prepareSignupPayload, which caches dataKek
  }
  if (!cachedDataKek) {
    throw new Error("dataKek not available — call genSession() first");
  }
  return cachedDataKek;
}

export async function getPayload() {
  if (!cachedPayload) {
    cachedPayload = await prepareSignupPayload(TEST_PASSWORD);
  }
  return cachedPayload;
}

export async function signup() {
  const payload = await getPayload();
  const res = await app.request("/api/v1/auth/sign-up/email", {
    method: "POST",
    body: JSON.stringify({
      name: "Usman Ghani",
      email: TEST_EMAIL,
      password: payload.authKey,
      image: "https://example.com/image.png",
      kdfSalt: payload.kdfSalt,
      firstName: "Usman",
      lastName: "Ghani",
      username: "UsmanDev24",
    }),
    headers: {
      "Content-Type": "application/json",
    },
  });
  const resJson = await res.json();
  if (!resJson.token) {
    console.error("Failed To Sign UP new Test User \nAll Test are cancled")
    process.exit(1)
  }
  return res.headers.getSetCookie().join(";");
}

export async function setUpUserKeys(cookies: string) {
  const payload = await getPayload();

  const res = await app.request("/api/v1/users/me/keys", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      userId: "",
    }),
    headers: {
      "Content-Type": "application/json",
      Cookie: cookies,
    },
  });
  return res.json();
}

export async function genSession() {
  if (cachedCookies) return cachedCookies;
  await db.delete(usersTable);
  cachedCookies = await signup();
  const userkeys = await setUpUserKeys(cachedCookies);
  if (!userkeys.boxPub) throw new Error("Fail to Setup user keys")
  return cachedCookies;
}

function from_base64(base64: string) {
  return sodium.from_base64(base64, sodium.base64_variants.ORIGINAL)
} 
function to_base64(bytes: Uint8Array): string {
  return sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);
}