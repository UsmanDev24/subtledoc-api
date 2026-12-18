import {
  S3Client,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  ListBucketsCommand,
  ListObjectsCommand,
  DeleteBucketCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const isProd = process.env.NODE_ENV === "production";
const OCI_REGION = process.env.OCI_REGION!;
const bucketName = process.env.OCI_BUCKETNAME!;

// Container-to-container (e.g., http://s3:4566)
const internalEndpoint = process.env.OCI_ENDPOINT;

//  Browser-accessible URL signing (e.g., http://localhost:4566)
const publicEndpoint = process.env.OCI_PUBLIC_ENDPOINT;

const baseConfig = {
  region: OCI_REGION,
  credentials: {
    accessKeyId: process.env.OCI_ACCESSKEY!,
    secretAccessKey: process.env.OCI_SECRETKEY!,
  },
  forcePathStyle: true,
};

export const s3Client = new S3Client({
  ...baseConfig,
  endpoint: internalEndpoint,
});

const s3Presigner = isProd
  ? s3Client
  : new S3Client({
      ...baseConfig,
      endpoint: publicEndpoint,
    });

export async function createBucket(Bucket = bucketName) {
  return s3Client.send(new CreateBucketCommand({ Bucket }));
}

async function isBucketExist() {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }));
    return true;
  } catch (error: any) {
    // Only log unexpected errors; 404/NotFound simply means the bucket doesn't exist yet
    if (error?.$metadata?.httpStatusCode !== 404) {
      console.error("Error checking bucket existence:", error);
    }
    return false;
  }
}

export async function listBuckets() {
  return s3Client.send(new ListBucketsCommand({}));
}

export async function listObjects() {
  return s3Client.send(new ListObjectsCommand({ Bucket: bucketName }));
}

export async function getObject(Key: string) {
  return s3Client.send(
    new GetObjectCommand({
      Bucket: bucketName,
      Key,
    }),
  );
}

export async function getMediaUrl(
  objectKey: string,
  mimeType: string,
  originalFileName: string,
  expiresInSeconds = 3600,
) {
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: objectKey,
    ResponseContentType: mimeType,
    ResponseContentDisposition: `inline; filename="${originalFileName}"`,
    ResponseCacheControl: "private, max-age=3600",
  });

  // Uses s3Presigner so the signature matches http://localhost:4566 in dev
  return await getSignedUrl(s3Presigner, command, {
    expiresIn: expiresInSeconds,
  });
}

export async function putObject(
  key: string,
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
  type: string,
) {
  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: bucketName,
      Key: key,
      Body: body,
      ContentType: type,
    },
  });
  return upload.done();
}

export async function deleteFilesUnderPrefix(prefix: string) {
  let continuationToken: string | undefined;
  let totalDeleted = 0;

  do {
    const listResp: ListObjectsV2CommandOutput = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );

    const objects = listResp.Contents ?? [];
    if (objects.length === 0) break;

    const deleteResp = await s3Client.send(
      new DeleteObjectsCommand({
        Bucket: bucketName,
        Delete: {
          Objects: objects.map((obj) => ({ Key: obj.Key })),
          Quiet: true,
        },
      }),
    );

    if (deleteResp.Errors?.length) {
      console.error("Some deletes failed:", deleteResp.Errors);
    }

    totalDeleted += objects.length;
    continuationToken = listResp.NextContinuationToken;
  } while (continuationToken);

  console.log(`Deleted ${totalDeleted} objects under ${prefix}`);
}

export async function deleteObject(Key: string) {
  return s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key }));
}

// For development use only --------------------------
export async function deleteBucket(Bucket: string) {
  return s3Client.send(new DeleteBucketCommand({ Bucket }));
}

export async function initBucket() {
  const exists = await isBucketExist();
  if (!exists) {
    await createBucket(bucketName);
    console.log("-------- Bucket Creation Success ---------");
  } else {
    console.log("Bucket Already Exists");
  }
}
