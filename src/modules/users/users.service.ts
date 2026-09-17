import sodium, { to_hex } from "libsodium-wrappers-sumo";
import { BadRequestError, NotFoundError } from "../../utils/custom-errors";
import { UsersRepository, type UsersRepo } from "./users.repo";
import { UserKeysInput } from "./users.schema";

export class UsersService{
  constructor(private usersRepo: UsersRepo = new UsersRepository()) {
    
  }
  async getUserKeys (id: string) {
    const keys = await this.usersRepo.getUserKeys(id);
    if (!keys) throw new NotFoundError("User keys does not exist")
    return keys 
  }
  async insertUserKeys(input: UserKeysInput) {
    const keyExist = await this.usersRepo.getUserKeys(input.userId);
    if (keyExist) throw new BadRequestError("User Keys Already Set");
    const userKeys = await this.usersRepo.createUserKeys(input);
    return userKeys;
  }

  async getKdfSalt(email: string) {
    const salt = await this.usersRepo.findKdfSalt(email);
    if (!salt) {
      await sodium.ready;
      const rawSalt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
      const kdfSalt = sodium.to_base64(rawSalt);
      return {
        kdfSalt,
      };
    }
    return salt;
  }
}
