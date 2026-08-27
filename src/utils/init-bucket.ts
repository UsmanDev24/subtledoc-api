import { createBucket } from "../lib/s3";

await createBucket(process.env.OCI_BUCKETNAME)