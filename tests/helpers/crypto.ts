import sodium from "libsodium-wrappers-sumo";
import {
  getAccountKeyObj,
  asBS,
  to_base64,
  from_base64,
  getPayload,
} from "./signup";
import {
  DocWithTags,
  DocWithTagsUpdateInput,
} from "../../src/modules/docs/doc.schema";
import { getDoc } from "./doc-helpers";
let boxPriv: Uint8Array<ArrayBufferLike>;
const enc = new TextEncoder();

async function decryptBoxPriv(encBoxPriv: string, boxPrivIv: string) {
  if (boxPriv) return boxPriv;
  const accountKeyObj = await getAccountKeyObj();
  boxPriv = new Uint8Array(
    await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        additionalData: enc.encode("boxPriv|v1"),
        iv: asBS(from_base64(boxPrivIv)),
      },
      accountKeyObj,
      asBS(from_base64(encBoxPriv)),
    ),
  );
  return boxPriv;
}
type DocInput = {
  title?: string | undefined;
  preview?: string | undefined;
  remark?: string | undefined;
  content: string;
  authorId: string;
  id?: string | undefined;
  docKey?: Uint8Array<ArrayBufferLike> | undefined;
  tags?:
    | {
        createdAt?: Date | undefined;
        updatedAt?: Date | undefined;
        id?: string | undefined;
        name: string;
        authorId: string;
      }[]
    | undefined;
};

export async function encryptedDocBody({
  title,
  preview,
  remark,
  content,
  authorId,
  tags,
  id,
  docKey,
}: DocInput) {
  const jsonMetaData = JSON.stringify({
    title,
    preview,
    remark,
  });

  await sodium.ready;
  const payload = await getPayload();
  const encBoxPriv = payload.encBoxPriv;
  const boxPrivIv = payload.boxPrivIv;
  const boxPriv = await decryptBoxPriv(encBoxPriv, boxPrivIv);

  const boxPub = sodium.crypto_scalarmult_base(boxPriv);
  if (!docKey) docKey = sodium.crypto_secretbox_keygen();

  const metadata_nonce = sodium.randombytes_buf(
    sodium.crypto_secretbox_NONCEBYTES,
  );
  const metadata = sodium.crypto_secretbox_easy(
    jsonMetaData,
    metadata_nonce,
    docKey,
  );

  const content_nonce = sodium.randombytes_buf(
    sodium.crypto_secretbox_NONCEBYTES,
  );
  const encryptedContent = sodium.crypto_secretbox_easy(
    content,
    content_nonce,
    docKey,
  );

  const key = sodium.crypto_box_seal(docKey, boxPub);
  return {
    metadata: to_base64(metadata),
    metadata_nonce: to_base64(metadata_nonce),
    content: to_base64(encryptedContent),
    content_nonce: to_base64(content_nonce),
    key: to_base64(key),
    authorId,
    tags,
    id,
  };
}

export async function decryptDocBody({
  metadata,
  metadata_nonce,
  content,
  content_nonce,
  key,
  ...restDoc
}: DocWithTags) {
  await sodium.ready;

  const payload = await getPayload();
  const encBoxPriv = payload.encBoxPriv;
  const boxPrivIv = payload.boxPrivIv;
  const boxPriv = await decryptBoxPriv(encBoxPriv, boxPrivIv);

  const boxPub = sodium.crypto_scalarmult_base(boxPriv);

  const docKey = sodium.crypto_box_seal_open(from_base64(key), boxPub, boxPriv);

  const unboxedMetadata = sodium.crypto_secretbox_open_easy(
    from_base64(metadata),
    from_base64(metadata_nonce),
    docKey,
    "text",
  );

  const { title, preview, remark } = JSON.parse(unboxedMetadata);

  let unboxedContent;
  if (content && content_nonce)
    unboxedContent = sodium.crypto_secretbox_open_easy(
      from_base64(content),
      from_base64(content_nonce),
      docKey,
      "text",
    );

  return {
    title,
    preview,
    remark,
    content: unboxedContent,
    key: to_base64(docKey),
    ...restDoc,
  };
}
type DocUpdateInput = {
  title?: string | undefined;
  preview?: string | undefined;
  remark?: string | undefined;
  content: string;
  authorId: string;
  id: string;
  tags?:
    | {
        createdAt?: Date | undefined;
        updatedAt?: Date | undefined;
        id?: string | undefined;
        name: string;
        authorId: string;
      }[]
    | undefined;
};

export async function encryptDocUpdateInput({
  id,
  title,
  remark,
  preview,
  content,
  authorId,
  tags,
}: DocUpdateInput) {
  const existingDoc = await (await getDoc(id)).json();
  if (!title) title = existingDoc.title;
  if (!remark) remark = existingDoc.remark;
  if (!preview) preview = existingDoc.preview;
  await sodium.ready;
  const docKey = from_base64(existingDoc.key);

  return encryptedDocBody({
    title,
    preview,
    remark,
    content,
    authorId,
    tags,
    id,
    docKey,
  });
}

export async function encryptedFile(plainFile: Bun.BunFile) {
  const jsonMetaData = {
    name: plainFile.name,
    type: plainFile.type,
    lastModified: plainFile.lastModified,
  };
  await sodium.ready;
  const payload = await getPayload();
  const encBoxPriv = payload.encBoxPriv;
  const boxPrivIv = payload.boxPrivIv;
  const boxPriv = await decryptBoxPriv(encBoxPriv, boxPrivIv);

  const boxPub = sodium.crypto_scalarmult_base(boxPriv);
  const key = sodium.crypto_secretbox_keygen();

  const metadata_nonce = sodium.randombytes_buf(
    sodium.crypto_secretbox_NONCEBYTES,
  );
  const metadata = sodium.crypto_secretbox_easy(
    JSON.stringify(jsonMetaData),
    metadata_nonce,
    key,
  );
  const object_nonce = sodium.randombytes_buf(
    sodium.crypto_secretbox_NONCEBYTES,
  );
  const fileBuffer = await plainFile.bytes();
  const encryptedBytes = sodium.crypto_secretbox_easy(
    fileBuffer,
    object_nonce,
    key,
  );
  return {
    metadata: to_base64(metadata),
    metadata_nonce: to_base64(metadata_nonce),
    object_nonce: to_base64(object_nonce),
    key: to_base64(sodium.crypto_box_seal(key, boxPub)),
    encryptedBytes,
  };
}

export async function decryptFile(input: {
  metadata: string;
  metadata_nonce: string;
  object_nonce: string;
  key: string;
  encryptedBytes: Uint8Array<ArrayBuffer>
}) {
  await sodium.ready;
  const payload = await getPayload();
  const encBoxPriv = payload.encBoxPriv;
  const boxPrivIv = payload.boxPrivIv;
  const boxPriv = await decryptBoxPriv(encBoxPriv, boxPrivIv);

  const boxPub = sodium.crypto_scalarmult_base(boxPriv);
  const key = sodium.crypto_box_seal_open(from_base64(input.key), boxPub, boxPriv);

  const unboxedMetadata = sodium.crypto_secretbox_open_easy(
    from_base64(input.metadata),
    from_base64(input.metadata_nonce),
    key,
    "text",
  );
  const fileBytes = sodium.crypto_secretbox_open_easy(
    input.encryptedBytes,
    from_base64(input.object_nonce),
    key,
  );
  return {
    fileBytes,
    unboxedMetadata: JSON.parse(unboxedMetadata) as {name: string, type: string, }
  }
}
