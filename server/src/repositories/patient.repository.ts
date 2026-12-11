import { FilterQuery, ProjectionType } from 'mongoose';
import { IPatient, PatientModel } from '../models/Patient.model';
import { BaseRepository } from './base.repository';

class PatientRepository extends BaseRepository<IPatient> {
  constructor() {
    super(PatientModel);
  }

  async findActiveById(id: string) {
    return PatientModel.findOne({ _id: id, isDeleted: false }).lean();
  }

  async findPaginated(
    filter: FilterQuery<IPatient>,
    projection: ProjectionType<IPatient>,
    sort: Record<string, 1 | -1>,
    skip: number,
    limit: number
  ) {
    return Promise.all([
      PatientModel.find(filter, projection).sort(sort).skip(skip).limit(limit).lean(),
      PatientModel.countDocuments(filter)
    ]);
  }
}

export const patientRepository = new PatientRepository();
