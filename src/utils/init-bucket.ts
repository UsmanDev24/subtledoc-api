import { createBucket, initBucket } from "../lib/s3";
try {
  await initBucket()
} catch (error) {
  console.error(error)
}
