export function getBucketSize() {
  const value = process.env.BUCKET_SIZE_MB;
  if (!value) {
    throw new Error("Missing Env BUCKET_SIZE_MB ")
  }
  return 1024 * 1024 * 1024 * parseInt(value);
}

export function getUserStorageLimit() {
  const value = process.env.USER_STORAGE_LIMIT_MB;
  if (!value) {
    throw new Error("Missing Env USER_STORAGE_LIMIT_MB ")
  }
  return 1024 * 1024 * parseInt(value);
}
