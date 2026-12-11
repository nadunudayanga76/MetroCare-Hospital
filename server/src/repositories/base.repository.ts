import { ClientSession, Document, FilterQuery, Model, PopulateOptions, UpdateQuery } from 'mongoose';

export class BaseRepository<T extends Document> {
  constructor(protected readonly model: Model<T>) {}

  async findById(id: string, populate?: PopulateOptions | PopulateOptions[], session?: ClientSession | null) {
    const query = this.model.findById(id);
    if (session) query.session(session);
    if (populate) query.populate(populate);
    return query.lean();
  }

  async findOne(
    filter: FilterQuery<T>,
    populate?: PopulateOptions | PopulateOptions[],
    session?: ClientSession | null
  ) {
    const query = this.model.findOne(filter);
    if (session) query.session(session);
    if (populate) query.populate(populate);
    return query.lean();
  }

  async count(filter: FilterQuery<T> = {}): Promise<number> {
    return this.model.countDocuments(filter);
  }

  async updateById(id: string, update: UpdateQuery<T>, session?: ClientSession | null) {
    return this.model
      .findByIdAndUpdate(id, update, {
        new: true,
        runValidators: true,
        ...(session ? { session } : {})
      })
      .lean();
  }
}
