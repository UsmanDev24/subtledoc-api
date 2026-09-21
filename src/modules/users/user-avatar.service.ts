import { eq } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { usersTable } from "../../db/schema";
import { putObject } from "../../lib/s3";
import { createRandomStringGenerator } from "@better-auth/utils/random";

const generateRandomId = createRandomStringGenerator("a-z", "0-9", "A-Z");

export async function handlePostSignupAvatar(id: string): Promise<void> {
  const user = await db.query.usersTable.findFirst({
    where: { id },
  });
  if (!user?.image) {
    console.log(`[save-avatar] No image URL found for user: ${id}`);
    return;
  }

  const { bodyStream, contentType } = await fetchImage(user.image);
  if (!bodyStream) return;

  const key = `users/${id}/avatars/${generateRandomId(24)}`;
  await putObject(key, bodyStream, contentType);
  await db
    .update(usersTable)
    .set({ avatarKey: key })
    .where(eq(usersTable.id, id));

  console.log(`[save-avatar] Successfully saved avatar`);
}

async function fetchImage(
  url: string,
): Promise<{
  bodyStream: ReadableStream<Uint8Array<ArrayBuffer>> | null;
  contentType: string;
}> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Failed to fetch image from ${url}. HTTP Status: ${response.status}`,
    );
  }

  const contentType = response.headers.get("content-type") || "image/jpeg";
  const bodyStream = response.body;

  return { bodyStream, contentType };
}
