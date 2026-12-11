import { IUser, UserModel } from '../models/User.model';
import { BaseRepository } from './base.repository';

class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(UserModel);
  }

  async findByIdentifierWithPassword(identifier: string) {
    const normalized = identifier.trim().toLowerCase();
    return UserModel.findOne({
      $or: [{ email: normalized }, { username: normalized }]
    })
      .select('+passwordHash')
      .populate({
        path: 'roleId',
        populate: { path: 'permissions' }
      });
  }

  async findActiveByIdWithPermissions(userId: string) {
    return UserModel.findById(userId)
      .populate({
        path: 'roleId',
        populate: { path: 'permissions' }
      })
      .lean();
  }

  async existsByEmailOrUsername(email: string, username: string) {
    return UserModel.findOne({
      $or: [{ email: email.trim().toLowerCase() }, { username: username.trim().toLowerCase() }]
    }).lean();
  }
}

export const userRepository = new UserRepository();
