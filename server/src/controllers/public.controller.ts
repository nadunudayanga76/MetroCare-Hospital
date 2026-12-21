import { Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/database';
import { env } from '../config/env';
import { BedModel } from '../models/Bed.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel } from '../models/Doctor.model';
import { LaboratoryTestModel } from '../models/LaboratoryTest.model';
import { WardModel } from '../models/Ward.model';
import { answerHospitalQuestion } from '../services/assistant.service';
import { BadRequestError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Returns strictly non-sensitive, public-safe hospital metadata for the
 * landing page (departments, public specialist directory, bed capacity, health).
 * Never exposes any patient PHI, financial figures, or staff credentials.
 */
export const getPublicHospitalOverview = asyncHandler(async (req: Request, res: Response) => {
  const [
    dbHealth,
    departments,
    totalDepartments,
    doctors,
    totalDoctors,
    totalWards,
    totalBeds,
    availableBeds,
    totalLabTests
  ] = await Promise.all([
    checkDatabaseHealth(),
    DepartmentModel.find({ isActive: true })
      .select('code name description location contactExtension')
      .sort({ name: 1 })
      .limit(20)
      .lean(),
    DepartmentModel.countDocuments({ isActive: true }),
    DoctorModel.find({ isActive: true })
      .select(
        'doctorCode specialization experienceYears qualifications consultationFee departmentId userId'
      )
      .populate('userId', 'firstName lastName')
      .populate('departmentId', 'name code')
      .sort({ experienceYears: -1 })
      .limit(24)
      .lean(),
    DoctorModel.countDocuments({ isActive: true }),
    WardModel.countDocuments({ isActive: true }),
    BedModel.countDocuments({ isActive: true }),
    BedModel.countDocuments({ isActive: true, status: 'Available' }),
    LaboratoryTestModel.countDocuments({ isActive: true })
  ]);

  const publicDoctors = doctors.map((d) => {
    const u = d.userId as unknown as { firstName?: string; lastName?: string } | null;
    const dept = d.departmentId as unknown as { _id?: unknown; name?: string; code?: string } | null;
    return {
      id: String(d._id),
      doctorCode: d.doctorCode,
      fullName: `Dr. ${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim(),
      specialization: d.specialization,
      departmentId: dept?._id ? String(dept._id) : undefined,
      department: dept?.name ?? 'General Medicine',
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      qualifications: d.qualifications
    };
  });

  sendSuccess(
    req,
    res,
    {
      hospitalName: env.HOSPITAL_NAME,
      database: dbHealth,
      stats: {
        departmentsCount: totalDepartments,
        doctorsCount: totalDoctors,
        wardsCount: totalWards,
        totalBeds,
        availableBeds,
        labTestsCount: totalLabTests
      },
      departments,
      doctors: publicDoctors
    },
    'Public hospital overview retrieved'
  );
});

export const askHospitalAssistant = asyncHandler(async (req: Request, res: Response) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    throw new BadRequestError('Please type a question for the MetroCare assistant');
  }
  if (message.length > 500) {
    throw new BadRequestError('Question must be 500 characters or fewer');
  }

  const result = await answerHospitalQuestion(message);
  sendSuccess(req, res, result, 'Assistant response generated');
});
