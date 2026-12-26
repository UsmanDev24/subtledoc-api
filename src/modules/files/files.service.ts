import {
  deleteFilesUnderPrefix,
  deleteObject,
  getMediaUrl,
  putObject,
} from "../../lib/s3";
import {  NotFoundError } from "../../utils/custom-errors";
import { DrizzleTxManager} from "../common/drizzle-tx-manager";
import { updateBucketUsage } from '../usage/usage.service';
import { FilesRepository, FilesRepo } from "./files.repo";
import { FileFormInput } from "./files.schema";

function createObjectKey(ownerId: string, objectId: string) {
  return `users/${ownerId}/encrypted/${objectId}`;
}
export class FilesService {
  constructor(
    private filesRepo: FilesRepo = new FilesRepository(),
    private txManager = new DrizzleTxManager(),
  ) {}

  async getALL(ownerId: string) {
    return await this.filesRepo.findALL(ownerId);
  }

  async getFile(ownerId: string, fileId: string) {
    const encFile = await this.filesRepo.find(ownerId, fileId);
    if (!encFile) throw new NotFoundError("File Does Not Exist");
    const objectKey = `users/${ownerId}/encrypted/${encFile.objectId}`;
    const objectURL = await getMediaUrl(objectKey);
    return { objectURL, ...encFile };
  }

  async createFile(ownerId: string, input: FileFormInput) {
    const objectId = crypto.getRandomValues(new Uint8Array(24)).toHex();
    const objectKey = createObjectKey(ownerId, objectId);
    const encryptedBlob = input.encryptedBlob;

    // This will throw Error If Bucket Usage Limit Excced
    await updateBucketUsage(ownerId, encryptedBlob.size);

    try {
      await putObject(objectKey, encryptedBlob.stream(), encryptedBlob.type);
    } catch (err) {
      // compensate: release the reserved quota since the upload failed
      await updateBucketUsage(ownerId, -encryptedBlob.size);
      throw err;
    }

    const encFile = await this.filesRepo.create({
      ownerId,
      size: encryptedBlob.size,
      objectId,
      ...input,
    });
    const objectURL = await getMediaUrl(objectKey);
    return { objectURL, ...encFile};
  }

  async removeFile(ownerId: string, fileId: string) {
    const encFile = await this.filesRepo.find(ownerId, fileId);
    if (!encFile) throw new NotFoundError("File Does Not Exist");
    const objectKey = createObjectKey(ownerId, encFile.objectId);
    await deleteObject(objectKey);
    await updateBucketUsage(ownerId, -encFile.size)
    return this.filesRepo.remove(ownerId, fileId);
  }

  async deleteALLFiles(ownerId: string) {
    const bucketBytesUsed = await this.filesRepo.getUsedBytes(ownerId)
    await deleteFilesUnderPrefix(`users/${ownerId}/encrypted`)
    await updateBucketUsage(ownerId, - bucketBytesUsed);
    return this.filesRepo.removeAll(ownerId)
  }

  async linkDoc(ownerId: string, fileId: string, docId: string) {
    const result = await this.txManager.run(async (uow) => {
      const doc = await uow.docsRepo.existsById(ownerId, docId);
      if (!doc)
        throw new NotFoundError("Cannot Link A Doc which Does not exist");
      const encFile = await uow.filesRepo.existsById(ownerId, fileId);
      if (!encFile)
        throw new NotFoundError("Cannot Link A File which Does not exist");
      return await uow.filesRepo.linkDoc(fileId, docId);
    });
    return result;
  }

  
}
