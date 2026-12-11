import { AppointmentModel, IAppointment } from '../models/Appointment.model';
import { BaseRepository } from './base.repository';

class AppointmentRepository extends BaseRepository<IAppointment> {
  constructor() {
    super(AppointmentModel);
  }

  async findOverlappingBookings(params: {
    doctorId: string;
    patientId: string;
    scheduledStart: Date;
    scheduledEnd: Date;
    excludeAppointmentId?: string;
  }) {
    const overlapBase = {
      status: { $nin: ['Cancelled', 'No Show'] },
      scheduledStart: { $lt: params.scheduledEnd },
      scheduledEnd: { $gt: params.scheduledStart },
      ...(params.excludeAppointmentId ? { _id: { $ne: params.excludeAppointmentId } } : {})
    };

    const [doctorConflict, patientConflict] = await Promise.all([
      AppointmentModel.findOne({ ...overlapBase, doctorId: params.doctorId }).lean(),
      AppointmentModel.findOne({ ...overlapBase, patientId: params.patientId }).lean()
    ]);

    return { doctorConflict, patientConflict };
  }
}

export const appointmentRepository = new AppointmentRepository();
