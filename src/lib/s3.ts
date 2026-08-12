import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  ListBucketsCommand,
  ListObjectsCommand,
  DeleteBucketCommand,
  DeleteObjectCommand,

} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const OCI_NAMESPACE = process.env.OCI_NAMESPACE! // Your unique OCI namespace
const OCI_REGION = process.env.OCI_REGION!
const endpoint = process.env.NODE_ENV ==="production" ? `https://${OCI_NAMESPACE}.compat.objectstorage.${OCI_REGION}.oraclecloud.com`: "http://localhost:4566"
export const s3Client = new S3Client({
  region: OCI_REGION,
  endpoint,
  credentials: {
    accessKeyId: process.env.OCI_ACCESSKEY!,
    secretAccessKey: process.env.OCI_SECRETKEY!,
  },
  forcePathStyle: true,
});

const bucketName = process.env.OCI_BUCKETNAME!;

async function createBucket(Bucket = bucketName) {
  return s3Client.send(new CreateBucketCommand({Bucket}))
}

async function isBucketExit() {
  try {
    return await s3Client.send(new HeadBucketCommand({Bucket: bucketName}))
  } catch (error) {
    console.error(error)
    return false
  }
}
async function listBuckets() {
  return s3Client.send(
    new ListBucketsCommand({ BucketRegion: process.env.AWS_REGION }),
  );
}

export async function listObjects() {
  return s3Client.send(
    new ListObjectsCommand({ Bucket: bucketName }),
  );
}

export async function getObject( Key: string) {
  return s3Client.send(new GetObjectCommand({
    Bucket: bucketName,
    Key,
  }))
}

export async function getMediaUrl( objectKey: string, mimeType: string, originalFileName: string, expiresInSeconds = 3600) {
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: objectKey,
    ResponseContentType: mimeType,
    ResponseContentDisposition: `inline; filename="${originalFileName}"`,
    ResponseCacheControl: "private max-age=3600"
  });

  return await getSignedUrl(s3Client, command, {
    expiresIn: expiresInSeconds,
  });
}
export async function putObject(key: string, body: ReadableStream<Uint8Array<ArrayBuffer>>, type: string) {
  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: bucketName,
      Key: key, 
      Body: body,
      ContentType: type
    }
  })
  return upload.done()
}
export async function deleteObject( Key: string) {
  return s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key }));
}
// For development use only --------------------------
async function deleteBucket(Bucket: string) {
  return s3Client.send(new DeleteBucketCommand({ Bucket }));
}

async function initBucket() {
  const isBucket = await isBucketExit()
  console.log(isBucket)
  if(!isBucket) {
    
    await createBucket(bucketName)
    console.log("Bucket created")
  }
}

//--------------------------------------------------------