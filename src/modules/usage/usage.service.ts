import {
  GlobalStorageFullError,
  UserQuotaExceededError,
} from "../../utils/custom-errors";
import { DrizzleTxManager } from "../common/drizzle-tx-manager";
import { getBucketSize, getUserStorageLimit } from "../../utils/bucket-limits";
const txManager = new DrizzleTxManager();

export function updateBucketUsage(userId: string, bytes: number) {
  return txManager.run(async (uow) => {
    const globalUsage = await uow.usageRepo.updateGlobalBucketUsage(bytes);

    if (globalUsage.bucketBytesUsed > getBucketSize()) {
      throw new GlobalStorageFullError();
    }

    const userUsage = await uow.usageRepo.updateUserBucketUsage(userId, bytes);

    if (userUsage.bucketBytesUsed > getUserStorageLimit()) {
      throw new UserQuotaExceededError();
    }
    return { globalUsage, userUsage };
  });
}
