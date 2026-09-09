import { BadRequestError, NotFoundError } from "../../utils/custom-errors";
import { TagsCacheRepository } from "./tags.cache";
import { TagsRepository, TagsRepo } from "./tags.repo";
import { type TagInput, type TagUpdateInput } from "./tags.schema";
const CACHE_ENABLED = process.env.CACHE_ENABLED === "true";
export class TagsService {
  constructor(
    private tagsRepo: TagsRepo = CACHE_ENABLED
      ? new TagsCacheRepository()
      : new TagsRepository()
  ) {}
  async getAll(authorId: string) {
    return this.tagsRepo.findAll(authorId);
  }

  async get(authorId: string, id: string) {
    const tag = await this.tagsRepo.find(authorId, id);
    if (!tag) throw new NotFoundError("Tag Does Not Exist");
    return tag;
  }

  async getByName(authorId: string, name: string) {
    const tag = await this.tagsRepo.findByName(authorId, name);
    if (!tag) throw new NotFoundError("Tag Does Not Exist");
    return tag;
  }

  async create(input: TagInput) {
    const newTag = await this.tagsRepo.create(input);
    if (!newTag)
      throw new BadRequestError("Bad Request | Tag Name or Id Already Exist");
    return newTag;
  }

  async getWithDocs(authorId: string, tagId: string) {
    const tagWithDocs = await this.tagsRepo.findWithDocs(authorId, tagId);
    if (!tagWithDocs) throw new NotFoundError();
    return tagWithDocs;
  }

  async updateName(input: TagUpdateInput) {
    try {
      const updated = await this.tagsRepo.update(input);
      if (!updated) throw new NotFoundError();
      return updated;
    } catch (error) {
      console.error(error);
      throw new BadRequestError("Tag Name Already Exist");
    }
  }

  async destroy(authorId: string, tagId: string) {
    const deleted = await this.tagsRepo.destroy(authorId, tagId);
    if (!deleted) throw new NotFoundError("Tag Does Not Exist");
    return deleted;
  }
}
