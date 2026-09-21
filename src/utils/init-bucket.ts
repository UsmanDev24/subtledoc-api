import { createBucket } from "../lib/s3";
try {
  await createBucket(process.env.OCI_BUCKETNAME)
  console.log("-------- Bucket Creation Success ---------")
} catch (error) {
  console.error(error)
}
