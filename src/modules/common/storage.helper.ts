import {
  GlobalStorageFullError,
  UserQuotaExceededError,
} from "../../utils/custom-errors";
import { DrizzleTxManager } from "./drizzle-tx-manager";
import { getBucketSize, getUserStorageLimit } from "../../utils/bucket-limits";
const txManager = new DrizzleTxManager();

export function updateStorageUsage(userId: string, bytes: number) {
  return txManager.run(async (uow) => {
    const globalStorage = await uow.bucketUsageRepo.updateUsage(bytes);

    if (
      globalStorage.bytes_used &&
      globalStorage.bytes_used > getBucketSize()
    ) {
      throw new GlobalStorageFullError();
    }

    const userStorage = await uow.usersRepo.updateUsedStorage(userId, bytes);

    if (
      userStorage.bytes_used &&
      userStorage.bytes_used > getUserStorageLimit()
    ) {
      throw new UserQuotaExceededError();
    }
    return { globalStorage, userStorage };
  });
}
