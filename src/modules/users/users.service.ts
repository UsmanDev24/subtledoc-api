import sodium, { to_hex } from "libsodium-wrappers-sumo";
import { BadRequestError, NotFoundError } from "../../utils/custom-errors";
import { UsersRepository, type UsersRepo } from "./users.repo";
import { UserKeysInput } from "./users.schema";
import { getMediaUrl } from "../../lib/s3";
import { updateAvatar } from "./user-avatar.service";

export class UsersService {
  constructor(private usersRepo: UsersRepo = new UsersRepository()) {}

  async getUserKeys(id: string) {
    const keys = await this.usersRepo.getUserKeys(id);
    if (!keys) throw new NotFoundError("User keys does not exist");
    return keys;
  }
  async insertUserKeys(input: UserKeysInput) {
    const keyExist = await this.usersRepo.getUserKeys(input.userId);
    if (keyExist) throw new BadRequestError("User Keys Already Set");
    const userKeys = await this.usersRepo.createUserKeys(input);
    return userKeys;
  }

  async getAvatarUrl(id: string, avatarId?: string) {
    if (avatarId) {
      return getMediaUrl(
        `users/${id}/avatar/${avatarId}`,
        "image/jpeg",
        " ",
        300,
      );
    }
    const user = await this.usersRepo.findAvatar(id);
    if (!user || !user.avatarKey)
      throw new NotFoundError("User Or Avatar Does Not Exit");
    return getMediaUrl(user.avatarKey, "image/jpeg", " ", 300);
  }

  async updateAvatar(id: string, avatarFile: File) {
    return updateAvatar(id, avatarFile);
  }

  async getKdfSalt(email: string) {
    const startedAt = Date.now();
    await sodium.ready;

    const salt = await this.usersRepo.findKdfSalt(email);

    const kdfSalt = salt
      ? salt.kdfSalt
      : sodium.to_base64(
          sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES),
        );

    // Pad response time to a fixed minimum so existing vs non-existing
    // emails aren't distinguishable via latency.
    const MIN_RESPONSE_MS = 150; // tune based on your real DB p99 lookup time
    const elapsed = Date.now() - startedAt;
    if (elapsed < MIN_RESPONSE_MS) {
      await new Promise((resolve) =>
        setTimeout(resolve, MIN_RESPONSE_MS - elapsed),
      );
    }

    return { kdfSalt };
  }
}
