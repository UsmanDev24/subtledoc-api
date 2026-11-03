import { db, type DBOrTx } from "../../db/drizzle";
import { NotFoundError, BadRequestError } from "../../utils/custom-errors";
import { UsersKeysRepository } from "./keys.repo";
import type { KeysInput, KdfSalt } from "./keys.schema";


export class UserKeysService {
  constructor (private keysRepo = new UsersKeysRepository(db) ) {}

  async getUserKeys(userId: string) {
    const keys = await this.keysRepo.getUserKeys(userId);
    if (!keys) throw new NotFoundError("User keys does not exist");
    return keys;
  }
  async insertUserKeys(input: KeysInput) {
    const keyExist = await this.keysRepo.getUserKeys(input.userId);
    if (keyExist) throw new BadRequestError("User Keys Already Set");
    const userKeys = await this.keysRepo.createUserKeys(input);
    return userKeys;
  }
  
  async getKdfSalt(email: string): Promise<KdfSalt> {
    const salt = await this.keysRepo.findKdfSalt(email)
    if (!salt) {
      return fakeKdfSalt(email)
    }
    return salt 
  }

}

function fakeKdfSalt(email: string) {
  const mac = new Bun.CryptoHasher("sha256", process.env.KDF_FAKE_SALT_SECRET
  )
    .update("kdfSalt-v1|" + email)
    .digest();
  return { 
    kdfSalt: new Uint8Array(mac.subarray(0, 16)).toBase64(),
    kdfVersion: 1,
    email: email
  } 
}