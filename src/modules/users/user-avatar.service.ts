import { putObject, deleteObject } from "../../lib/s3";
import { createRandomStringGenerator } from "@better-auth/utils/random";
import { updateBucketUsage } from "../usage/usage.service";
import { UsersRepository } from "./users.repo";
import { NotFoundError } from "../../utils/custom-errors";

const userRepo = new UsersRepository();
export function createAvatarObjectKey(ownerId: string, avatarId: string) {
  return `users/${ownerId}/images/${avatarId}`;
}
const generateRandomId = createRandomStringGenerator("a-z", "0-9", "A-Z");

export async function updateAvatar(userId: string, avatarFile: File) {
  const existingUser = await userRepo.findAvatar(userId);
  if (!existingUser) throw new NotFoundError("User Does not exist");

  const usageChange = avatarFile.size - (existingUser.avatarSize ?? 0);
  await updateBucketUsage(userId, usageChange);

  const avatarId = generateRandomId(24);
  const objectKey = createAvatarObjectKey(userId, avatarId);

  try {
    await putObject(objectKey, avatarFile.stream(), avatarFile.type);
  } catch (error) {
    await updateBucketUsage(userId, -usageChange);
    console.error(
      `[ user-avatar service ] failed to save new avatar to bucket  : ${userId}`,
    );
    throw error;
  }
  if (existingUser.avatarId) await deleteObject(createAvatarObjectKey(userId, existingUser.avatarId));

  return await userRepo.updateAvatar({
    id: userId,
    avatarId,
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

  await updateBucketUsage(id, contentLength);

  const avatarId = generateRandomId(24);
  const objectKey = createAvatarObjectKey(id, avatarId);
  try {
    await putObject(objectKey, bodyStream, contentType);
  } catch (error) {
    await updateBucketUsage(id, -contentLength);
    throw error;
  }
  try {
    await userRepo.updateAvatar({
      id,
      avatarId,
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
