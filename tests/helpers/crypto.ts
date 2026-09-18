import sodium from "libsodium-wrappers-sumo";
import { getDataKek, getPayload } from "./signup";
import {
  DocWithTags,
  DocWithTagsUpdateInput,
} from "../../src/modules/docs/doc.schema";
import { getDoc } from "../routes/docs.test";

let boxPriv: Uint8Array<ArrayBufferLike>;

async function decryptBoxPriv(encryptedBoxPriv: string, boxPrivNonce: string) {
  if (boxPriv) return boxPriv;
  await sodium.ready;
  boxPriv = sodium.crypto_secretbox_open_easy(
    from_base64(encryptedBoxPriv),
    from_base64(boxPrivNonce),
    await getDataKek(),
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
  const encryptedBoxPriv = (await getPayload()).encryptedBoxPriv;
  const boxPrivNonce = (await getPayload()).boxPrivNonce;
  const boxPriv = await decryptBoxPriv(encryptedBoxPriv, boxPrivNonce);

  const boxPub = from_base64((await getPayload()).boxPub);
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

  const key_nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);

  const key = sodium.crypto_box_easy(docKey, key_nonce, boxPub, boxPriv);
  return {
    metadata: to_base64(metadata),
    metadata_nonce: to_base64(metadata_nonce),
    content: to_base64(encryptedContent),
    content_nonce: to_base64(content_nonce),
    key: to_base64(key),
    key_nonce: to_base64(key_nonce),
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
  key_nonce,
  ...restDoc
}: DocWithTags) {
  await sodium.ready;

  const encryptedBoxPriv = (await getPayload()).encryptedBoxPriv;
  const boxPrivNonce = (await getPayload()).boxPrivNonce;
  const boxPriv = await decryptBoxPriv(encryptedBoxPriv, boxPrivNonce);

  const boxPub = from_base64((await getPayload()).boxPub);

  const docKey = sodium.crypto_box_open_easy(
    from_base64(key),
    from_base64(key_nonce),
    boxPub,
    boxPriv,
  );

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
function from_base64(base64: string) {
  return sodium.from_base64(base64, sodium.base64_variants.ORIGINAL);
}
function to_base64(bytes: Uint8Array): string {
  return sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);
}
