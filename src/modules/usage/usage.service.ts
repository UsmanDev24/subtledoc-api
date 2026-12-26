import {
  GlobalStorageFullError,
  UserQuotaExceededError,
} from "../../utils/custom-errors";
import { getBucketSize, getUserStorageLimit } from "../../utils/bucket-limits";
import { DrizzleTxManager } from "../common/drizzle-tx-manager";
import { UsageRepository } from "./usage.repo";

export class UsageService {
  constructor(
    private readonly txManager: DrizzleTxManager,
    private readonly usageRepo: UsageRepository,
  ) {}

  updateBucketUsage(userId: string, bytes: number) {
    return this.txManager.run(async (uow) => {
      const globalUsage = await uow.usageRepo.updateGlobalBucketUsage(bytes);
      if (globalUsage.bucketBytesUsed > getBucketSize()) {
        throw new GlobalStorageFullError();
      }

      const userUsage = await uow.usageRepo.updateUserBucketUsage(
        userId,
        bytes,
      );
      if (userUsage.bucketBytesUsed > getUserStorageLimit()) {
        throw new UserQuotaExceededError();
      }

      return { globalUsage, userUsage };
    });
  }

  async getUserUsage(userId: string) {
    const bucketUsed = await this.usageRepo.getUserBucketUsage(userId);
    return {
      bucketBytesLimit: getUserStorageLimit(),
      ...bucketUsed
    }
  }
}

const usageService = new UsageService(
  new DrizzleTxManager(),
  new UsageRepository(),
);

export const updateBucketUsage = (userId: string, bytes: number) =>
  usageService.updateBucketUsage(userId, bytes);

export const getUserUsage = (userId: string) =>
  usageService.getUserUsage(userId);
