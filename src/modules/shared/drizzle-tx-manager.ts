import { db as defaultDb, DrizzleDatabase } from "../../db/drizzle";
import { type DocsRepo, DocsRepository } from "../docs/doc.repo";
import { TagsRepository, TagsRepo } from "../tags/tags.repo";

export interface UnitOfWork {
  docsRepo: DocsRepo;
  tagsRepo: TagsRepo;
}
export interface TransactionManager {
  run<T>(work: (uow: UnitOfWork) => Promise<T>): Promise<T>;
}

export class DrizzleTxManager implements TransactionManager {
  constructor(private database: DrizzleDatabase = defaultDb) {}

  async run<T>(work: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    return await this.database.transaction(async (tx) => {
      const uow: UnitOfWork = {
        docsRepo: new DocsRepository(tx),
        tagsRepo: new TagsRepository(tx)
      };
      return await work(uow);
    }, );
  }
}
