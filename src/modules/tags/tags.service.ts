import { BadRequestError, NotFoundError } from "../../utils/custom-errors";
import { TagsRepository, TagsRepo } from "./tags.repo";
import { type TagInput, type TagUpdateInput } from "./tags.schema";

export class TagsService {
  constructor(private tagsRepo: TagsRepo = new TagsRepository()) {}
  async getAll(authorId: string) {
    return this.tagsRepo.findAll(authorId);
  }

  async create(input: TagInput) {
    const newTag = await this.tagsRepo.create(input);
    if (!newTag)
      throw new BadRequestError("Bad Request | Tag Name or Id Already Exist");
    return newTag;
  }

  async readWithDocs(authorId: string, tagId: string) {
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
      console.error(error)
      throw new BadRequestError("Tag Name Already Exist");
    }
  }

  async destroy(authorId: string, tagId: string) {
    const deleted = await this.tagsRepo.destroy(authorId, tagId);
    if (!deleted) throw new NotFoundError("Tag Does Not Exist");
    return deleted;
  }
}
