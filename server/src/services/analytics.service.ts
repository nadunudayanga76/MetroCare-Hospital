import { Request } from 'express';
import { env } from '../config/env';
import { PERMISSIONS, PermissionKey } from '../constants/permissions';
import { ROLE_CODES } from '../constants/roles';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { BedModel } from '../models/Bed.model';
import { DoctorModel } from '../models/Doctor.model';
import { EmployeeModel } from '../models/Employee.model';
import { InvoiceModel } from '../models/Invoice.model';
import { InvoiceItemModel } from '../models/InvoiceItem.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { LabResultModel } from '../models/LabResult.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { MedicineModel } from '../models/Medicine.model';
import { NursingNoteModel } from '../models/NursingNote.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { BadRequestError, ForbiddenError } from '../utils/AppError';

function getTodayUtcRange(): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start.getTime() + 86400_000);
  return { start, end };
}

function getDateFilter(query: Record<string, unknown>, field: string): Record<string, unknown> {
  const range: Record<string, Date> = {};
  if (typeof query.fromDate === 'string' && query.fromDate) range.$gte = new Date(query.fromDate);
  if (typeof query.toDate === 'string' && query.toDate) {
    const to = new Date(query.toDate);
    to.setUTCHours(23, 59, 59, 999);
    range.$lte = to;
  }
  return Object.keys(range).length > 0 ? { [field]: range } : {};
}

export async function getRoleDashboardSummary(req: Request) {
  const role = req.user!.roleCode;
  const { start: todayStart, end: todayEnd } = getTodayUtcRange();
  const expiryHorizon = new Date(Date.now() + env.PHARMACY_EXPIRY_ALERT_DAYS * 86400_000);

  if (role === ROLE_CODES.ADMIN) {
    const [
      totalPatients,
      todaysAppointments,
      completedAppointments,
      totalDoctors,
      totalEmployees,
      currentInpatients,
      pendingLabRequests,
      lowStockCount,
      expiringCount,
      revenueAgg,
      outstandingAgg,
      monthlyRevenue,
      appointmentsByStatus
    ] = await Promise.all([
      PatientModel.countDocuments({ isDeleted: false }),
      AppointmentModel.countDocuments({ scheduledStart: { $gte: todayStart, $lt: todayEnd } }),
      AppointmentModel.countDocuments({ status: 'Completed' }),
      DoctorModel.countDocuments({ isActive: true }),
      EmployeeModel.countDocuments({ status: 'Active' }),
      AdmissionModel.countDocuments({ status: 'Admitted' }),
      LabRequestModel.countDocuments({ status: { $in: ['Requested', 'Sample Collected', 'Processing'] } }),
      MedicineModel.countDocuments({
        isActive: true,
        $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }
      }),
      MedicineModel.countDocuments({ isActive: true, expiryDate: { $lte: expiryHorizon } }),
      PaymentModel.aggregate([
        { $match: { verificationStatus: { $nin: ['Pending Verification', 'Rejected'] } } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } }
      ]),
      InvoiceModel.aggregate([
        { $match: { paymentStatus: { $in: ['Pending', 'Partially Paid'] } } },
        { $group: { _id: null, totalBalance: { $sum: '$balanceAmount' } } }
      ]),
      PaymentModel.aggregate([
        {
          $match: {
            type: 'Payment',
            verificationStatus: { $nin: ['Pending Verification', 'Rejected'] }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
            revenue: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        { $limit: 12 }
      ]),
      AppointmentModel.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ])
    ]);

    const collected =
      (revenueAgg.find((r) => r._id === 'Payment')?.total ?? 0) -
      (revenueAgg.find((r) => r._id === 'Refund')?.total ?? 0);

    return {
      role,
      kpis: {
        totalPatients,
        todaysAppointments,
        completedAppointments,
        totalDoctors,
        totalEmployees,
        currentInpatients,
        pendingLabRequests,
        pharmacyAlerts: lowStockCount + expiringCount,
        totalRevenue: Math.round(collected * 100) / 100,
        outstandingBalance: Math.round((outstandingAgg[0]?.totalBalance ?? 0) * 100) / 100
      },
      charts: {
        monthlyRevenue: monthlyRevenue.map((m) => ({
          month: m._id,
          revenue: Math.round(m.revenue * 100) / 100,
          payments: m.count
        })),
        appointmentsByStatus: appointmentsByStatus.map((a) => ({
          name: a._id,
          value: a.count
        }))
      }
    };
  }

  if (role === ROLE_CODES.DOCTOR) {
    const docFilter = req.user?.doctorId ? { doctorId: req.user.doctorId } : {};
    const [
      todaysAppointments,
      totalAppointments,
      totalConsultations,
      pendingLabs,
      verifiedLabs,
      issuedPrescriptions,
      upcomingList,
      checkedInQueue,
      verifiedLabRequests
    ] = await Promise.all([
      AppointmentModel.countDocuments({
        ...docFilter,
        scheduledStart: { $gte: todayStart, $lt: todayEnd }
      }),
      AppointmentModel.countDocuments(docFilter),
      MedicalRecordModel.countDocuments(docFilter),
      LabRequestModel.countDocuments({
        ...docFilter,
        status: { $in: ['Requested', 'Sample Collected', 'Processing', 'Completed'] }
      }),
      LabRequestModel.countDocuments({ ...docFilter, status: 'Verified' }),
      PrescriptionModel.countDocuments(docFilter),
      AppointmentModel.find({
        ...docFilter,
        status: { $in: ['Scheduled', 'Confirmed', 'Checked In', 'In Progress'] }
      })
        .sort({ scheduledStart: 1 })
        .limit(8)
        .populate('patientId', 'patientId firstName lastName')
        .lean(),
      OutpatientVisitModel.find({
        ...docFilter,
        status: { $in: ['Waiting', 'In Consultation'] }
      })
        .sort({ visitDate: 1 })
        .limit(12)
        .populate('patientId', 'patientId firstName lastName gender dateOfBirth bloodGroup medicalOverview')
        .populate('appointmentId', 'appointmentNumber scheduledStart status')
        .lean(),
      LabRequestModel.find({ ...docFilter, status: 'Verified' })
        .sort({ updatedAt: -1 })
        .limit(8)
        .populate('patientId', 'patientId firstName lastName')
        .populate('testId', 'testCode name')
        .lean()
    ]);

    const verifiedIds = verifiedLabRequests.map((lr) => lr._id);
    const verifiedResults = await LabResultModel.find({ labRequestId: { $in: verifiedIds } }).lean();
    const vrMap = new Map(verifiedResults.map((r) => [String(r.labRequestId), r]));

    return {
      role,
      kpis: {
        todaysAppointments,
        totalAppointments,
        totalConsultations,
        pendingLabs,
        verifiedLabs,
        issuedPrescriptions
      },
      upcomingAppointments: upcomingList,
      checkedInQueue,
      recentVerifiedLabs: verifiedLabRequests.map((lr) => ({
        ...lr,
        result: vrMap.get(String(lr._id)) ?? null
      }))
    };
  }

  if (role === ROLE_CODES.NURSE) {
    const [currentInpatients, availableBeds, occupiedBeds, notesToday, activeAdmissions] =
      await Promise.all([
        AdmissionModel.countDocuments({ status: 'Admitted' }),
        BedModel.countDocuments({ isActive: true, status: 'Available' }),
        BedModel.countDocuments({ isActive: true, status: 'Occupied' }),
        NursingNoteModel.countDocuments({ recordedAt: { $gte: todayStart, $lt: todayEnd } }),
        AdmissionModel.find({ status: 'Admitted' })
          .sort({ admissionDate: -1 })
          .limit(10)
          .populate('patientId', 'patientId firstName lastName')
          .populate('wardId', 'name type')
          .populate('bedId', 'bedNumber')
          .lean()
      ]);

    return {
      role,
      kpis: { currentInpatients, availableBeds, occupiedBeds, notesToday },
      activeAdmissions
    };
  }

  if (role === ROLE_CODES.RECEPTIONIST) {
    const [
      totalPatients,
      todaysAppointments,
      checkedInCount,
      availableBeds,
      recentAppointments
    ] = await Promise.all([
      PatientModel.countDocuments({ isDeleted: false }),
      AppointmentModel.countDocuments({ scheduledStart: { $gte: todayStart, $lt: todayEnd } }),
      AppointmentModel.countDocuments({ status: 'Checked In' }),
      BedModel.countDocuments({ isActive: true, status: 'Available' }),
      AppointmentModel.find({ status: { $in: ['Scheduled', 'Confirmed', 'Checked In'] } })
        .sort({ scheduledStart: 1 })
        .limit(10)
        .populate('patientId', 'patientId firstName lastName')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .lean()
    ]);

    return {
      role,
      kpis: { totalPatients, todaysAppointments, checkedInCount, availableBeds },
      upcomingAppointments: recentAppointments
    };
  }

  if (role === ROLE_CODES.LAB_STAFF) {
    const [requested, sampleCollected, processing, awaitingVerification, verifiedToday, statusAgg] =
      await Promise.all([
        LabRequestModel.countDocuments({ status: 'Requested' }),
        LabRequestModel.countDocuments({ status: 'Sample Collected' }),
        LabRequestModel.countDocuments({ status: 'Processing' }),
        LabRequestModel.countDocuments({ status: 'Completed' }),
        LabRequestModel.countDocuments({
          status: 'Verified',
          updatedAt: { $gte: todayStart, $lt: todayEnd }
        }),
        LabRequestModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
      ]);

    return {
      role,
      kpis: { requested, sampleCollected, processing, awaitingVerification, verifiedToday },
      charts: {
        statusBreakdown: statusAgg.map((s) => ({ name: s._id, value: s.count }))
      }
    };
  }

  if (role === ROLE_CODES.PHARMACIST) {
    const [
      totalMedicines,
      lowStockCount,
      expiringSoonCount,
      expiredCount,
      pendingPrescriptions,
      dispensedTotal,
      pendingPrescriptionList,
      stockAlertMedicines
    ] = await Promise.all([
      MedicineModel.countDocuments({ isActive: true }),
      MedicineModel.countDocuments({
        isActive: true,
        $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }
      }),
      MedicineModel.countDocuments({
        isActive: true,
        expiryDate: { $gt: new Date(), $lte: expiryHorizon }
      }),
      MedicineModel.countDocuments({ isActive: true, expiryDate: { $lte: new Date() } }),
      PrescriptionModel.countDocuments({ status: { $in: ['Pending', 'Partially Dispensed'] } }),
      PrescriptionModel.countDocuments({ status: 'Dispensed' }),
      PrescriptionModel.find({ status: { $in: ['Pending', 'Partially Dispensed'] } })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('patientId', 'patientId firstName lastName')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .lean(),
      MedicineModel.find({
        isActive: true,
        $or: [
          { $expr: { $lte: ['$stockQuantity', '$reorderLevel'] } },
          { expiryDate: { $lte: expiryHorizon } }
        ]
      })
        .sort({ stockQuantity: 1, expiryDate: 1 })
        .limit(10)
        .select('medicineCode name stockQuantity reorderLevel expiryDate unitPrice')
        .lean()
    ]);

    return {
      role,
      kpis: {
        totalMedicines,
        lowStockCount,
        expiringSoonCount,
        expiredCount,
        pendingPrescriptions,
        dispensedTotal
      },
      pendingPrescriptionList,
      stockAlertMedicines
    };
  }

  if (role === ROLE_CODES.PATIENT) {
    const pid = req.user?.patientId;
    if (!pid) {
      return {
        role,
        kpis: {
          upcomingAppointments: 0,
          totalVisits: 0,
          verifiedLabReports: 0,
          activePrescriptions: 0,
          outstandingBalance: 0
        },
        upcomingAppointments: [],
        recentVisits: [],
        recentLabRequests: [],
        recentPrescriptions: [],
        recentInvoices: []
      };
    }

    const [
      patientProfile,
      upcomingAppointments,
      totalVisits,
      recentVisits,
      recentLabRequests,
      recentPrescriptions,
      recentInvoices,
      pendingVerificationPayments,
      latestMedicalRecord
    ] = await Promise.all([
      PatientModel.findById(pid)
        .select(
          'patientId firstName lastName bloodGroup dateOfBirth gender contactNumber email emergencyContact medicalOverview registrationDate'
        )
        .lean(),
      AppointmentModel.find({
        patientId: pid,
        status: { $in: ['Scheduled', 'Confirmed', 'Checked In', 'In Progress'] }
      })
        .sort({ scheduledStart: 1 })
        .limit(8)
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .populate('departmentId', 'name')
        .lean(),
      OutpatientVisitModel.countDocuments({ patientId: pid }),
      OutpatientVisitModel.find({ patientId: pid })
        .sort({ visitDate: -1 })
        .limit(6)
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .populate('departmentId', 'name')
        .populate('appointmentId', 'appointmentNumber status scheduledStart')
        .lean(),
      LabRequestModel.find({ patientId: pid })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('testId', 'testCode name')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .lean(),
      PrescriptionModel.find({ patientId: pid })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .lean(),
      InvoiceModel.find({ patientId: pid }).sort({ issueDate: -1 }).limit(6).lean(),
      PaymentModel.find({
        patientId: pid,
        verificationStatus: 'Pending Verification'
      })
        .sort({ paymentDate: -1 })
        .populate('invoiceId', 'invoiceNumber')
        .lean(),
      MedicalRecordModel.findOne({ patientId: pid })
        .sort({ visitDate: -1 })
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .select('recordNumber visitDate chiefComplaint vitals diagnoses followUpDate doctorId')
        .lean()
    ]);

    const labIds = recentLabRequests.map((l) => l._id);
    const labResults = await LabResultModel.find({
      labRequestId: { $in: labIds },
      isVerified: true
    }).lean();
    const resMap = new Map(labResults.map((r) => [String(r.labRequestId), r]));

    const outstandingBalance = recentInvoices
      .filter((inv) => ['Pending', 'Partially Paid'].includes(inv.paymentStatus))
      .reduce((sum, inv) => sum + (inv.balanceAmount || 0), 0);

    // Derive live Care Journey stage from the patient's most recent active appointment or visit
    const latestVisit = recentVisits[0] ?? null;
    const activeApt = upcomingAppointments[0] ?? null;
    const journeyVisitId = latestVisit ? String(latestVisit._id) : null;
    const journeyHasEmr = Boolean(
      latestMedicalRecord &&
        (!journeyVisitId ||
          latestVisit?.status === 'Completed' ||
          latestVisit?.status === 'In Consultation' ||
          latestMedicalRecord.visitDate)
    );
    const journeyLabs = recentLabRequests.filter(
      (l) => !journeyVisitId || String(l.outpatientVisitId ?? '') === journeyVisitId
    );
    const journeyRxs = recentPrescriptions.filter(
      (rx) => !journeyVisitId || String(rx.outpatientVisitId ?? '') === journeyVisitId
    );
    const latestInv = recentInvoices[0] ?? null;

    let currentJourneyStage = 0; // 1=Booked, 2=Checked In, 3=Consultation, 4=Lab/Pharmacy, 5=Billing, 6=Completed
    let journeyLabel = '';
    let journeyRef = '';
    if (latestVisit || activeApt) {
      if (latestVisit && latestVisit.status === 'Completed') {
        currentJourneyStage = 6;
        journeyLabel = 'Visit Completed';
        journeyRef = latestVisit.visitNumber;
      } else if (latestInv && ['Pending', 'Partially Paid'].includes(latestInv.paymentStatus)) {
        currentJourneyStage = 5;
        journeyLabel = 'Invoice Ready for Payment';
        journeyRef = latestInv.invoiceNumber;
      } else if (
        journeyLabs.some((l) => l.status !== 'Cancelled') ||
        journeyRxs.some((r) => r.status !== 'Cancelled')
      ) {
        currentJourneyStage = 4;
        journeyLabel = 'Lab & Pharmacy Processing';
        journeyRef = latestVisit?.visitNumber || activeApt?.appointmentNumber || '';
      } else if (latestVisit?.status === 'In Consultation' || (latestVisit && journeyHasEmr)) {
        currentJourneyStage = 3;
        journeyLabel = 'Doctor Consultation';
        journeyRef = latestVisit?.visitNumber || '';
      } else if (
        latestVisit?.status === 'Waiting' ||
        activeApt?.status === 'Checked In' ||
        activeApt?.status === 'In Progress'
      ) {
        currentJourneyStage = 2;
        journeyLabel = 'Checked In — Waiting Queue';
        journeyRef = latestVisit?.visitNumber || activeApt?.appointmentNumber || '';
      } else if (activeApt) {
        currentJourneyStage = 1;
        journeyLabel = 'Appointment Confirmed';
        journeyRef = activeApt.appointmentNumber;
      }
    }

    return {
      role,
      patientProfile,
      latestMedicalRecord: latestMedicalRecord ?? null,
      careJourney:
        currentJourneyStage > 0
          ? {
              stage: currentJourneyStage,
              statusLabel: journeyLabel,
              referenceNumber: journeyRef,
              doctorName: latestVisit?.doctorId
                ? `Dr. ${(latestVisit.doctorId as unknown as { userId?: { firstName?: string; lastName?: string } })?.userId?.firstName ?? ''} ${(latestVisit.doctorId as unknown as { userId?: { firstName?: string; lastName?: string } })?.userId?.lastName ?? ''}`.trim()
                : activeApt?.doctorId
                  ? `Dr. ${(activeApt.doctorId as unknown as { userId?: { firstName?: string; lastName?: string } })?.userId?.firstName ?? ''} ${(activeApt.doctorId as unknown as { userId?: { firstName?: string; lastName?: string } })?.userId?.lastName ?? ''}`.trim()
                  : undefined,
              departmentName:
                (latestVisit?.departmentId as unknown as { name?: string })?.name ||
                (activeApt?.departmentId as unknown as { name?: string })?.name
            }
          : null,
      kpis: {
        upcomingAppointments: upcomingAppointments.length,
        totalVisits,
        verifiedLabReports: labResults.length,
        activePrescriptions: recentPrescriptions.length,
        outstandingBalance: Math.round(outstandingBalance * 100) / 100
      },
      upcomingAppointments,
      recentVisits,
      recentLabRequests: recentLabRequests.map((l) => ({
        ...l,
        result: resMap.get(String(l._id)) ?? null
      })),
      recentPrescriptions,
      recentInvoices,
      pendingVerificationPayments
    };
  }

  // ACCOUNTANT
  const [
    paymentTotals,
    receivablesAgg,
    byChargeType,
    byMethod,
    monthlyRevenue,
    pendingVerifications
  ] = await Promise.all([
    PaymentModel.aggregate([
      { $match: { verificationStatus: { $nin: ['Pending Verification', 'Rejected'] } } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } }
    ]),
    InvoiceModel.aggregate([
      { $match: { paymentStatus: { $in: ['Pending', 'Partially Paid'] } } },
      { $group: { _id: null, totalBalance: { $sum: '$balanceAmount' }, count: { $sum: 1 } } }
    ]),
    InvoiceItemModel.aggregate([
      { $group: { _id: '$chargeType', total: { $sum: '$lineTotal' } } }
    ]),
    PaymentModel.aggregate([
      {
        $match: {
          type: 'Payment',
          verificationStatus: { $nin: ['Pending Verification', 'Rejected'] }
        }
      },
      { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]),
    PaymentModel.aggregate([
      {
        $match: {
          type: 'Payment',
          verificationStatus: { $nin: ['Pending Verification', 'Rejected'] }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
          revenue: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } },
      { $limit: 12 }
    ]),
    PaymentModel.find({ verificationStatus: 'Pending Verification' })
      .sort({ paymentDate: -1 })
      .limit(15)
      .populate('invoiceId', 'invoiceNumber totalAmount balanceAmount')
      .populate('patientId', 'patientId firstName lastName')
      .lean()
  ]);

  const totalCollected =
    (paymentTotals.find((p) => p._id === 'Payment')?.total ?? 0) -
    (paymentTotals.find((p) => p._id === 'Refund')?.total ?? 0);

  return {
    role,
    kpis: {
      totalCollected: Math.round(totalCollected * 100) / 100,
      outstandingReceivables: Math.round((receivablesAgg[0]?.totalBalance ?? 0) * 100) / 100,
      openInvoicesCount: receivablesAgg[0]?.count ?? 0,
      pendingVerificationsCount: pendingVerifications.length
    },
    pendingVerifications,
    charts: {
      byChargeType: byChargeType.map((c) => ({
        name: c._id,
        value: Math.round(c.total * 100) / 100
      })),
      byMethod: byMethod.map((m) => ({
        name: m._id,
        value: Math.round(m.total * 100) / 100,
        count: m.count
      })),
      monthlyRevenue: monthlyRevenue.map((m) => ({
        month: m._id,
        revenue: Math.round(m.revenue * 100) / 100
      }))
    }
  };
}

const REPORT_PERMISSION_MAP: Record<string, PermissionKey[]> = {
  patients: [PERMISSIONS.REPORTS_CLINICAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  appointments: [PERMISSIONS.REPORTS_CLINICAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  doctors: [PERMISSIONS.REPORTS_CLINICAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  admissions: [PERMISSIONS.REPORTS_CLINICAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  revenue: [PERMISSIONS.REPORTS_FINANCIAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  payments: [PERMISSIONS.REPORTS_FINANCIAL, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  pharmacy: [PERMISSIONS.REPORTS_PHARMACY, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  laboratory: [PERMISSIONS.REPORTS_LABORATORY, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW],
  staff: [PERMISSIONS.REPORTS_STAFF, PERMISSIONS.REPORTS_SYSTEM_OVERVIEW]
};

export async function generateReport(type: string, query: Record<string, unknown>, req: Request) {
  const required = REPORT_PERMISSION_MAP[type];
  if (!required) {
    throw new BadRequestError(`Unsupported report type '${type}'`);
  }

  const userPerms = new Set(req.user!.permissions);
  if (!required.some((p) => userPerms.has(p))) {
    throw new ForbiddenError(`You are not authorized to access the '${type}' report`);
  }

  switch (type) {
    case 'patients': {
      const dateFilter = getDateFilter(query, 'registrationDate');
      const rows = await PatientModel.find({ isDeleted: false, ...dateFilter })
        .select('patientId firstName lastName gender bloodGroup status registrationDate contactNumber')
        .sort({ registrationDate: -1 })
        .limit(500)
        .lean();
      const byGender = await PatientModel.aggregate([
        { $match: { isDeleted: false, ...dateFilter } },
        { $group: { _id: '$gender', count: { $sum: 1 } } }
      ]);
      return {
        type,
        summary: { totalPatients: rows.length },
        chart: byGender.map((g) => ({ name: g._id, value: g.count })),
        rows: rows.map((r) => ({
          PatientID: r.patientId,
          Name: `${r.firstName} ${r.lastName}`,
          Gender: r.gender,
          BloodGroup: r.bloodGroup,
          Status: r.status,
          Registered: new Date(r.registrationDate).toISOString().slice(0, 10)
        }))
      };
    }

    case 'appointments': {
      const dateFilter = getDateFilter(query, 'scheduledStart');
      const rows = await AppointmentModel.find(dateFilter)
        .populate('patientId', 'patientId firstName lastName')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
        .populate('departmentId', 'name')
        .sort({ scheduledStart: -1 })
        .limit(500)
        .lean();
      const byStatus = await AppointmentModel.aggregate([
        { $match: dateFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      return {
        type,
        summary: { totalAppointments: rows.length },
        chart: byStatus.map((s) => ({ name: s._id, value: s.count })),
        rows: rows.map((r) => {
          const p = r.patientId as unknown as { patientId?: string; firstName?: string; lastName?: string };
          const d = r.doctorId as unknown as { userId?: { firstName?: string; lastName?: string } };
          const dept = r.departmentId as unknown as { name?: string };
          return {
            AppointmentNumber: r.appointmentNumber,
            Date: new Date(r.scheduledStart).toISOString().slice(0, 16).replace('T', ' '),
            Patient: `${p?.firstName ?? ''} ${p?.lastName ?? ''} (${p?.patientId ?? ''})`,
            Doctor: `Dr. ${d?.userId?.firstName ?? ''} ${d?.userId?.lastName ?? ''}`,
            Department: dept?.name ?? '',
            Status: r.status,
            Fee: r.consultationFeeSnapshot
          };
        })
      };
    }

    case 'doctors': {
      const doctors = await DoctorModel.find()
        .populate('userId', 'firstName lastName email')
        .populate('departmentId', 'name')
        .lean();
      const apptCounts = await AppointmentModel.aggregate([
        { $group: { _id: '$doctorId', total: { $sum: 1 } } }
      ]);
      const countMap = new Map(apptCounts.map((c) => [String(c._id), c.total as number]));
      const rows = doctors.map((d) => {
        const u = d.userId as unknown as { firstName?: string; lastName?: string };
        const dept = d.departmentId as unknown as { name?: string };
        return {
          DoctorCode: d.doctorCode,
          Doctor: `Dr. ${u?.firstName ?? ''} ${u?.lastName ?? ''}`,
          Department: dept?.name ?? '',
          Specialization: d.specialization,
          ConsultFee: d.consultationFee,
          Appointments: countMap.get(String(d._id)) ?? 0
        };
      });
      return {
        type,
        summary: { totalDoctors: rows.length },
        chart: rows.map((r) => ({ name: r.Doctor, value: r.Appointments })),
        rows
      };
    }

    case 'revenue': {
      const dateFilter = getDateFilter(query, 'issueDate');
      const invoices = await InvoiceModel.find({
        paymentStatus: { $ne: 'Cancelled' },
        ...dateFilter
      })
        .populate('patientId', 'patientId firstName lastName')
        .sort({ issueDate: -1 })
        .limit(500)
        .lean();
      const byCharge = await InvoiceItemModel.aggregate([
        { $group: { _id: '$chargeType', total: { $sum: '$lineTotal' } } }
      ]);
      const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
      const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0);
      return {
        type,
        summary: {
          invoiceCount: invoices.length,
          totalBilled: Math.round(totalBilled * 100) / 100,
          totalCollected: Math.round(totalPaid * 100) / 100
        },
        chart: byCharge.map((c) => ({ name: c._id, value: Math.round(c.total * 100) / 100 })),
        rows: invoices.map((i) => {
          const p = i.patientId as unknown as { patientId?: string; firstName?: string; lastName?: string };
          return {
            InvoiceNumber: i.invoiceNumber,
            IssueDate: new Date(i.issueDate).toISOString().slice(0, 10),
            Patient: `${p?.firstName ?? ''} ${p?.lastName ?? ''}`,
            Total: i.totalAmount,
            Paid: i.paidAmount,
            Balance: i.balanceAmount,
            Status: i.paymentStatus
          };
        })
      };
    }

    case 'payments': {
      const dateFilter = getDateFilter(query, 'paymentDate');
      const payments = await PaymentModel.find(dateFilter)
        .populate('invoiceId', 'invoiceNumber')
        .populate('patientId', 'patientId firstName lastName')
        .sort({ paymentDate: -1 })
        .limit(500)
        .lean();
      const byMethod = await PaymentModel.aggregate([
        { $match: { type: 'Payment', ...dateFilter } },
        { $group: { _id: '$paymentMethod', total: { $sum: '$amount' } } }
      ]);
      return {
        type,
        summary: { paymentCount: payments.length },
        chart: byMethod.map((m) => ({ name: m._id, value: Math.round(m.total * 100) / 100 })),
        rows: payments.map((p) => {
          const inv = p.invoiceId as unknown as { invoiceNumber?: string };
          const pat = p.patientId as unknown as { firstName?: string; lastName?: string };
          return {
            ReceiptNumber: p.receiptNumber,
            Date: new Date(p.paymentDate).toISOString().slice(0, 10),
            Invoice: inv?.invoiceNumber ?? '',
            Patient: `${pat?.firstName ?? ''} ${pat?.lastName ?? ''}`,
            Type: p.type,
            Method: p.paymentMethod,
            Amount: p.amount
          };
        })
      };
    }

    case 'pharmacy': {
      const meds = await MedicineModel.find({ isActive: true })
        .populate('categoryId', 'name')
        .sort({ stockQuantity: 1 })
        .lean();
      const totalStockValue = meds.reduce((s, m) => s + m.stockQuantity * m.unitPrice, 0);
      return {
        type,
        summary: {
          totalSKUs: meds.length,
          inventoryValue: Math.round(totalStockValue * 100) / 100
        },
        chart: meds.slice(0, 10).map((m) => ({ name: m.name, value: m.stockQuantity })),
        rows: meds.map((m) => ({
          SKU: m.sku,
          Medicine: m.name,
          Strength: m.strength,
          Batch: m.batchNumber,
          Stock: m.stockQuantity,
          ReorderLevel: m.reorderLevel,
          UnitPrice: m.unitPrice,
          Expiry: new Date(m.expiryDate).toISOString().slice(0, 10)
        }))
      };
    }

    case 'laboratory': {
      const dateFilter = getDateFilter(query, 'createdAt');
      const reqs = await LabRequestModel.find(dateFilter)
        .populate('patientId', 'patientId firstName lastName')
        .populate('testId', 'testCode name category')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      const byStatus = await LabRequestModel.aggregate([
        { $match: dateFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      return {
        type,
        summary: { totalRequests: reqs.length },
        chart: byStatus.map((s) => ({ name: s._id, value: s.count })),
        rows: reqs.map((r) => {
          const p = r.patientId as unknown as { patientId?: string; firstName?: string; lastName?: string };
          const t = r.testId as unknown as { testCode?: string; name?: string };
          return {
            RequestNumber: r.requestNumber,
            Date: new Date(r.createdAt).toISOString().slice(0, 10),
            Patient: `${p?.firstName ?? ''} ${p?.lastName ?? ''}`,
            Test: `${t?.testCode ?? ''} — ${t?.name ?? ''}`,
            Priority: r.priority,
            Status: r.status,
            Fee: r.priceSnapshot
          };
        })
      };
    }

    case 'admissions': {
      const dateFilter = getDateFilter(query, 'admissionDate');
      const adms = await AdmissionModel.find(dateFilter)
        .populate('patientId', 'patientId firstName lastName')
        .populate('wardId', 'name type')
        .populate('bedId', 'bedNumber')
        .sort({ admissionDate: -1 })
        .limit(500)
        .lean();
      const byStatus = await AdmissionModel.aggregate([
        { $match: dateFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      return {
        type,
        summary: { totalAdmissions: adms.length },
        chart: byStatus.map((s) => ({ name: s._id, value: s.count })),
        rows: adms.map((a) => {
          const p = a.patientId as unknown as { firstName?: string; lastName?: string };
          const w = a.wardId as unknown as { name?: string };
          const b = a.bedId as unknown as { bedNumber?: string };
          return {
            AdmissionNumber: a.admissionNumber,
            Patient: `${p?.firstName ?? ''} ${p?.lastName ?? ''}`,
            Ward: w?.name ?? '',
            Bed: b?.bedNumber ?? '',
            Admitted: new Date(a.admissionDate).toISOString().slice(0, 10),
            Discharged: a.dischargeDate ? new Date(a.dischargeDate).toISOString().slice(0, 10) : 'Active',
            Status: a.status,
            DailyRate: a.dailyRateSnapshot
          };
        })
      };
    }

    case 'staff': {
      const emps = await EmployeeModel.find().populate('departmentId', 'name').lean();
      const byStatus = await EmployeeModel.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      return {
        type,
        summary: { totalEmployees: emps.length },
        chart: byStatus.map((s) => ({ name: s._id, value: s.count })),
        rows: emps.map((e) => {
          const dept = e.departmentId as unknown as { name?: string };
          return {
            EmployeeCode: e.employeeCode,
            Name: `${e.firstName} ${e.lastName}`,
            Department: dept?.name ?? '',
            JobTitle: e.jobTitle,
            Type: e.employmentType,
            Status: e.status,
            HireDate: new Date(e.hireDate).toISOString().slice(0, 10)
          };
        })
      };
    }

    default:
      throw new BadRequestError('Unsupported report type');
  }
}

export function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown): string => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}
