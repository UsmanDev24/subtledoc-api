import { BadRequestError, NotFoundError } from "../../utils/custom-errors";
import { UsersRepository, type UsersRepo } from "./users.repo";
import { getMediaUrl } from "../../lib/s3";
import { createAvatarObjectKey, updateAvatar } from "./user-avatar.service";

export class UsersService {
  constructor(private usersRepo: UsersRepo = new UsersRepository()) {}

  async getAvatarUrl(id: string, avatarId?: string) {
    if (avatarId) {
      return getMediaUrl(createAvatarObjectKey(id, avatarId), 300);
    }
    const user = await this.usersRepo.findAvatar(id);
    if (!user || !user.avatarId)
      throw new NotFoundError("User Or Avatar Does Not Exit");
    return getMediaUrl(createAvatarObjectKey(id, user.avatarId), 300);
  }

  async updateAvatar(id: string, avatarFile: File) {
    return updateAvatar(id, avatarFile);
  }
}
