import { honoApp } from "../../src/app";
import { test, describe, expect } from "bun:test";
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

type UsageResJson = {
  bucketBytesLimit: number;
  bucketBytesUsed: number;
  updatedAt: Date;
  userId: string;
};

const TEST_FILES = [
  "unsplash-test-1.jpg",
  "unsplash-test-2.jpg",
  "unsplash-test-3.jpg",
  "unsplash-test-4.jpg",
] as const;

const assetFile = (fileName: string) =>
  Bun.file(new URL(`../test-assets/${fileName}`, import.meta.url));

const authHeaders = async (extra: Record<string, string> = {}) => ({
  Cookie: await genSession(),
  ...extra,
});

const getUsage = async (): Promise<UsageResJson> => {
  const res = await honoApp.request("/api/v1/users/me/usage", {
    headers: await authHeaders(),
  });
  expect(res.status).toBe(200);
  return res.json();
};

const listFiles = async (): Promise<FileResJson[]> => {
  const res = await honoApp.request("/api/v1/files", {
    headers: await authHeaders(),
  });
  expect(res.status).toBe(200);
  return res.json();
};

const uploadEncryptedFile = async (fileName: string) => {
  const image = assetFile(fileName);
  expect(await image.exists()).toBe(true);

  const encrypted = await encryptedFile(image);
  const encryptedBytes = new Uint8Array(encrypted.encryptedBytes);

  const form = new FormData();
  form.append("encryptedBlob", new Blob([encryptedBytes]));
  form.append("metadata", encrypted.metadata);
  form.append("metadata_nonce", encrypted.metadata_nonce);
  form.append("object_nonce", encrypted.object_nonce);
  form.append("key", encrypted.key);

  const res = await honoApp.request("/api/v1/files", {
    method: "POST",
    body: form,
    headers: await authHeaders(),
  });
  expect(res.status).toBe(200);

  return encryptedBytes.byteLength;
};

const uploadAvatar = async (fileName: string) => {
  const image = assetFile(fileName);
  expect(await image.exists()).toBe(true);

  const formData = new FormData();
  formData.append("avatar", image, fileName);

  const res = await honoApp.request("/api/v1/users/me/avatar", {
    method: "POST",
    body: formData,
    headers: await authHeaders(),
  });
  expect(res.status).toBe(200);

  return image.size;
};

const deleteFile = async (fileId: string) => {
  const res = await honoApp.request(`/api/v1/files/${fileId}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  expect(res.status).toBe(200);
};

describe("Files, storage usage, and avatar routes", () => {
  let savedFile: FileResJson;
  let uploadedFiles: FileResJson[] = [];
  let batchBytes = 0;
  let usageBeforeAvatar = 0;
  let firstAvatarSize = 0;

  test("uploads an encrypted file", async () => {
    const before = (await getUsage()).bucketBytesUsed;
    const uploadedBytes = await uploadEncryptedFile("unsplash-test-4.jpg");

    const after = (await getUsage()).bucketBytesUsed;
    expect(after).toBe(before + uploadedBytes);
  });

  test("lists files and fetches file details", async () => {
    const files = await listFiles();
    expect(files.length).toBeGreaterThan(0);

    const detailRes = await honoApp.request(`/api/v1/files/${files[0].id}`, {
      headers: await authHeaders(),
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
    expect(await Bun.file(outUrl).exists()).toBe(true);
  });

  test("deletes the uploaded file and decreases usage", async () => {
    const before = (await getUsage()).bucketBytesUsed;
    await deleteFile(savedFile.id);

    const after = (await getUsage()).bucketBytesUsed;
    expect(after).toBe(before - savedFile.size);

    const files = await listFiles();
    expect(files.some((file) => file.id === savedFile.id)).toBe(false);
  });

  test("uploads 4 encrypted files and matches usage delta", async () => {
    const usageBefore = await getUsage();
    expect(usageBefore.bucketBytesLimit).toBeGreaterThan(0);

    for (const fileName of TEST_FILES) {
      batchBytes += await uploadEncryptedFile(fileName);
    }

    const usageAfter = await getUsage();
    expect(usageAfter.bucketBytesUsed).toBe(
      usageBefore.bucketBytesUsed + batchBytes,
    );

    uploadedFiles = await listFiles();
    expect(uploadedFiles.length).toBeGreaterThanOrEqual(TEST_FILES.length);
  });

  test("deletes one file and decreases usage accordingly", async () => {
    const fileToDelete = uploadedFiles[0];
    expect(fileToDelete).toBeDefined();

    const before = (await getUsage()).bucketBytesUsed;
    await deleteFile(fileToDelete.id);

    const after = (await getUsage()).bucketBytesUsed;
    expect(after).toBe(before - fileToDelete.size);

    const remainingFiles = await listFiles();
    expect(remainingFiles.some((file) => file.id === fileToDelete.id)).toBe(
      false,
    );
  });

  test("uploads unencrypted avatar and increases usage by raw file size", async () => {
    usageBeforeAvatar = (await getUsage()).bucketBytesUsed;
    const filesBefore = (await listFiles()).length;

    firstAvatarSize = await uploadAvatar("unsplash-test-2.jpg");

    const usageAfter = await getUsage();
    expect(usageAfter.bucketBytesUsed).toBe(
      usageBeforeAvatar + firstAvatarSize,
    );
    expect((await listFiles()).length).toBe(filesBefore);
  });

  test("fetches user avatar unencrypted", async () => {
    const res = await honoApp.request("/api/v1/users/me/avatar", {
      headers: await authHeaders(),
    });

    expect(res.status).toBe(302);
    const redirectURL = res.headers.get("Location") ?? "";
    const imageRes = await fetch(redirectURL);

    expect(imageRes.status).toBe(200);
    expect((await imageRes.bytes()).byteLength).toBe(firstAvatarSize);
  });

  test("replaces avatar and adjusts usage by raw size delta without deleting files", async () => {
    const filesBefore = (await listFiles()).length;
    const secondAvatarSize = await uploadAvatar("unsplash-test-1.jpg");

    const usageAfter = await getUsage();
    expect(usageAfter.bucketBytesUsed).toBe(
      usageBeforeAvatar + secondAvatarSize,
    );
    expect((await listFiles()).length).toBe(filesBefore);
  });
});
