import { honoApp } from "../../src/app";
import { test, describe, expect, beforeAll } from "bun:test";
import { genSession } from "../helpers/signup";
import { decryptFile, encryptedFile } from "../helpers/crypto";

type FileResJson = {
  id: string;
  size: number;
  metadata: string;
  metadata_nonce: string;
  object_nonce: string;
  objectId: string;
  key: string;
  ownerId: string;
  createdAt: Date;
  objectURL: string;
};

let cookies: string;
let savedFile: FileResJson;

const authHeaders = (extra: Record<string, string> = {}) => ({
  Cookie: cookies,
  ...extra,
});

beforeAll(async () => {
  cookies = await genSession();
});

describe("Files routes", () => {
  test("uploads an encrypted file", async () => {
    const image = Bun.file(
      new URL("../test-assets/unsplash-test-4.jpg", import.meta.url),
    );
    const encrypted = await encryptedFile(image);

    const form = new FormData();
    form.append(
      "encryptedBlob",
      new Blob([new Uint8Array(encrypted.encryptedBytes)]),
    );
    form.append("metadata", encrypted.metadata);
    form.append("metadata_nonce", encrypted.metadata_nonce);
    form.append("object_nonce", encrypted.object_nonce);
    form.append("key", encrypted.key);

    const res = await honoApp.request("/api/v1/files", {
      method: "POST",
      body: form,
      headers: authHeaders(),
    });

    expect(res.status).toBe(200);
  });

  test("lists files and fetches file details", async () => {
    const listRes = await honoApp.request("/api/v1/files", {
      headers: authHeaders(),
    });
    const files = await listRes.json();

    expect(listRes.status).toBe(200);
    expect(files.length).toBeGreaterThan(0);

    const detailRes = await honoApp.request(`/api/v1/files/${files[0].id}`, {
      headers: authHeaders(),
    });
    savedFile = await detailRes.json();

    expect(detailRes.status).toBe(200);
    expect(savedFile.objectURL).toBeString();

    const downloadRes = await fetch(savedFile.objectURL);
    expect(downloadRes.status).toBe(200);
  });

  test("downloads and decrypts the file", async () => {
    const downloadRes = await fetch(savedFile.objectURL);
    const encryptedBytes = await downloadRes.bytes();

    const { fileBytes, unboxedMetadata } = await decryptFile({
      ...savedFile,
      encryptedBytes,
    });

    const fileName = unboxedMetadata.name.split("/").pop();
    const outUrl = new URL(`../../temp/${fileName}`, import.meta.url);

    await Bun.write(outUrl, fileBytes);

    const writtenFile = Bun.file(outUrl);
    expect(await writtenFile.exists()).toBe(true);
  });
});
