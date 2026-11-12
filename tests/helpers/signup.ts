import app from "../../src/app";
import { db } from "../../src/db/drizzle";
import { usersTable } from "../../src/db/schema";
import sodium from "libsodium-wrappers-sumo";
await sodium.ready // Top level check to reduce the errors

export const TEST_PASSWORD = "very-difficult-password-please-change-me";
export const TEST_EMAIL = "usman@usman-ghani.dev";

let cachedCookies: string | undefined;
let cachedPayload: Awaited<ReturnType<typeof prepareSignupPayload>> | undefined;

// It is cached as non-extractable cryptoKey object
let cachedAccountKey: CryptoKey | undefined;

/**
 * Derive only the auth key from a password + salt. Used on the sign-in
 * path
 */
export async function deriveAuthkey(password: string, kdfSaltBase64: string) {
  
  const salt = from_base64(kdfSaltBase64);
  const masterSecret = sodium.crypto_pwhash(
    sodium.crypto_kdf_KEYBYTES,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    sodium.crypto_pwhash_MEMLIMIT_MODERATE,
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
 * salt. Used on sign-up
 */
export async function deriveClientKeys(
  password: string,
  kdfSaltBase64: string,
) {
  
  const salt = from_base64(kdfSaltBase64);
  
  // Argon2id Key Derivation -> Master Secret (32 bytes)
  const masterSecret = sodium.crypto_pwhash(
    sodium.crypto_kdf_KEYBYTES,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    sodium.crypto_pwhash_MEMLIMIT_MODERATE,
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
    dataKek, 
  };
}

/**
 * Build the full sign-up payload: derive keys, generate an identity
 * keypair, and encrypt the private key under the accountKeyObj
 *  non-extractable.
 */
export async function prepareSignupPayload(email: string, password: string) {
  
  const kdfSalt = to_base64(
    deriveSalt(email),
  );
  
  const { authKey, dataKek } = await deriveClientKeys(password, kdfSalt);
  const accountKey = sodium.crypto_secretbox_keygen();
  const boxPair = sodium.crypto_box_keypair();
  const signPair = sodium.crypto_sign_keypair();

  try {
    // 1. wrap accountKey under dataKek
    
    const dataKekObj = await crypto.subtle.importKey(
      "raw",
      asBS(dataKek),
      {name: "AES-GCM"},
      false,
      ['encrypt', 'decrypt']
    )
    const enc = new TextEncoder();

    const accountKeyIv = crypto.getRandomValues(new Uint8Array(12))
    
    const encAccountKey = await crypto.subtle.encrypt(
      {name: "AES-GCM",  iv: accountKeyIv,},
      dataKekObj,
      asBS(accountKey)
    )

    // 2. import accountKey as non-extractable (after wrapping)
    const accountKeyObj = await crypto.subtle.importKey(
      "raw",
      asBS(accountKey),
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"],
    );

    // Cache the accountkeyObj
    cachedAccountKey = accountKeyObj

    // 3. encrypt private keys with purpose-bound AAD

    const boxPrivIv = crypto.getRandomValues(new Uint8Array(12));
    const encBoxPriv = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: boxPrivIv,
        additionalData: enc.encode("boxPriv|v1"),
      },
      accountKeyObj,
      asBS(boxPair.privateKey),
    );

    const signPrivIv = crypto.getRandomValues(new Uint8Array(12));
    const encSignPriv = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: signPrivIv,
        additionalData: enc.encode("signPriv|v1"),
      },
      accountKeyObj,
      asBS(signPair.privateKey),
    );
    
    return {
      authKey,
      kdfSalt,
      encAccountKey: to_base64(encAccountKey),
      accountKeyIv: to_base64(accountKeyIv),
      encBoxPriv : to_base64(encBoxPriv),
      boxPrivIv: to_base64(boxPrivIv),
      encSignPriv: to_base64(encSignPriv),
      signPrivIv: to_base64(signPrivIv),
      signPub: to_base64(signPair.publicKey),
      boxPub: to_base64(boxPair.publicKey)
    }
  } finally {
    sodium.memzero(dataKek);
    sodium.memzero(accountKey);
    sodium.memzero(boxPair.privateKey);
    sodium.memzero(signPair.privateKey);
  }
}

export async function getAccountKeyObj(): Promise<CryptoKey> {
  if (!cachedAccountKey) {
    await getPayload(); // triggers prepareSignupPayload, which caches accountkeyObj
  }
  if (!cachedAccountKey) {
    throw new Error("accountKeyObj not available — call genSession() first");
  }
  return cachedAccountKey;
}

export async function getPayload() {
  if (!cachedPayload) {
    cachedPayload = await prepareSignupPayload(TEST_EMAIL, TEST_PASSWORD);
  }
  return cachedPayload;
}
export function deriveSalt(email: string): Uint8Array {
  return sodium.crypto_generichash(
    sodium.crypto_pwhash_SALTBYTES, // 16
    "subtledoc-kdf-salt-v1|" + email.trim().toLowerCase(),
    null
  );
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
    console.error("Failed To Sign UP new Test User \nAll Test are cancled");
    process.exit(1);
  }
  return res.headers.getSetCookie().join(";");
}

export async function setUpUserKeys(cookies: string) {
  const payload = await getPayload();

  const res = await app.request("/api/v1/keys/me", {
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
  
  if (!userkeys.boxPub) {
    console.error("Failed To SetUp Keys \nAll Test are cancled");
    process.exit(1);
  };
  return cachedCookies;
}

export function from_base64(base64: string) {
  return sodium.from_base64(base64, sodium.base64_variants.ORIGINAL);
}

export function to_base64(data: Uint8Array | ArrayBuffer): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);
}

export const asBS = (u: Uint8Array) => u as Uint8Array<ArrayBuffer>;
export { cachedAccountKey }