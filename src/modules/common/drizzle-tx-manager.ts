import { db as defaultDb, DrizzleDatabase } from "../../db/drizzle";
import { type DocsRepo, DocsRepository } from "../docs/doc.repo";
import { TagsRepository, TagsRepo } from "../tags/tags.repo";
import { UsersRepository, type UsersRepo } from "../users/users.repo";
import { BucketUsageRepository, type BucketUsageRepo } from "./bucket.repo";
import { type FilesRepo, FilesRepository } from "../files/files.repo";
export interface UnitOfWork {
  docsRepo: DocsRepo;
  tagsRepo: TagsRepo;
  filesRepo: FilesRepo;
  usersRepo: UsersRepo;
  bucketUsageRepo: BucketUsageRepo;
}
export interface TransactionManager {
  run<T>(work: (uow: UnitOfWork) => Promise<T>): Promise<T>;
}
UsersRepository;
export class DrizzleTxManager implements TransactionManager {
  constructor(private database: DrizzleDatabase = defaultDb) {}

  async run<T>(work: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    return await this.database.transaction(async (tx) => {
      const uow: UnitOfWork = {
        docsRepo: new DocsRepository(tx),
        tagsRepo: new TagsRepository(tx),
        filesRepo: new FilesRepository(tx),
        usersRepo: new UsersRepository(tx),
        bucketUsageRepo: new BucketUsageRepository(tx)
      };
      return await work(uow);
    });
  }
}
