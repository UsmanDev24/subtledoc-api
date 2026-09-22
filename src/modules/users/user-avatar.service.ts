import { putObject, deleteObject } from "../../lib/s3";
import { createRandomStringGenerator } from "@better-auth/utils/random";
import { updateStorageUsage } from "../common/storage.helper";
import { UsersRepository } from "./users.repo";
import { NotFoundError } from "../../utils/custom-errors";

const userRepo = new UsersRepository();

const generateRandomId = createRandomStringGenerator("a-z", "0-9", "A-Z");

export async function updateAvatar(userId: string, avatarFile: File) {
  const existingUser = await userRepo.findAvatar(userId);
  if (!existingUser) throw new NotFoundError("User Does not exist");

  const usageChange = avatarFile.size - (existingUser.avatarSize ?? 0);
  await updateStorageUsage(userId, usageChange);

  const avatarId = generateRandomId(24);
  const bucketKey = `users/${userId}/avatar/${avatarId}`;

  try {
    await putObject(bucketKey, avatarFile.stream(), avatarFile.type);
  } catch (error) {
    await updateStorageUsage(userId, -usageChange);
    console.error(
      `[ user-avatar service ] failed to save new avatar to bucket  : ${userId}`,
    );
    throw error;
  }
  if (existingUser.avatarKey) await deleteObject(existingUser.avatarKey);

  return await userRepo.updateAvatar({
    id: userId,
    avatarKey: bucketKey,
    avatarUrl: `/api/v1/users/${userId}/avatar/${avatarId}`,
    avatarSize: avatarFile.size,
  });
}

export async function handlePostSignupAvatar(id: string): Promise<void> {
  const user = await userRepo.find(id);
  if (!user?.image) {
    throw new Error(
      `[ user-avatar service ] No image URL found for user: ${id}`,
    );
  }
  const { bodyStream, contentType, contentLength } = await fetchImage(
    user.image,
  );
  if (!bodyStream)
    throw new Error(" [ user-avatar service ] No image body found");

  await updateStorageUsage(id, contentLength);

  const avatarId = generateRandomId(24);
  const bucketKey = `users/${id}/avatar/${avatarId}`;
  try {
    await putObject(bucketKey, bodyStream, contentType);
  } catch (error) {
    await updateStorageUsage(id, -contentLength);
    throw error;
  }
  try {
    await userRepo.updateAvatar({
      id,
      avatarKey: bucketKey,
      avatarUrl: `/api/v1/users/${id}/avatar/${avatarId}`,
      avatarSize: contentLength,
    });
  } catch (error) {
    console.error("[user-avatar service] Failed To Update DB");
    throw error;
  }
  console.log(`[user-avatar service] Successfully saved avatar`);
}

async function fetchImage(url: string): Promise<{
  bodyStream: ReadableStream<Uint8Array<ArrayBuffer>> | null;
  contentType: string;
  contentLength: number;
}> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Failed to fetch image from ${url}. HTTP Status: ${response.status}`,
    );
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  const lengthHeader = response.headers.get("content-length");
  const contentLength = lengthHeader ? parseInt(lengthHeader, 10) : 0;
  const bodyStream = response.body;

  return {
    bodyStream,
    contentType,
    contentLength: contentLength,
  };
}
