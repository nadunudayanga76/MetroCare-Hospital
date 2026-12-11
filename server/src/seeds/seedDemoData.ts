import { connectDatabase, disconnectDatabase } from '../config/database';
import { logger } from '../config/logger';
import { ROLE_CODES, RoleCode } from '../constants/roles';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { BedModel } from '../models/Bed.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel } from '../models/Doctor.model';
import { EmployeeModel } from '../models/Employee.model';
import { InvoiceModel } from '../models/Invoice.model';
import { InvoiceItemModel } from '../models/InvoiceItem.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { LabResultModel } from '../models/LabResult.model';
import { LaboratoryTestModel } from '../models/LaboratoryTest.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { MedicineModel } from '../models/Medicine.model';
import { MedicineCategoryModel } from '../models/MedicineCategory.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { RoleModel } from '../models/Role.model';
import { StockMovementModel } from '../models/StockMovement.model';
import { SupplierModel } from '../models/Supplier.model';
import { UserModel } from '../models/User.model';
import { WardModel } from '../models/Ward.model';
import { hashPassword } from '../utils/crypto';
import { seedRolesAndPermissions } from './seedRolesAndPermissions';

/**
 * Seeds realistic, 100% synthetic demonstration data for all 7 hospital roles
 * and interconnected clinical/financial workflows. Safe to run idempotently.
 */
export async function runDemoSeed(): Promise<void> {
  await seedRolesAndPermissions();

  const existingAdmin = await UserModel.findOne({ username: 'admin' }).lean();
  if (existingAdmin) {
    logger.info('Demo dataset already seeded (user "admin" exists). Skipping.');
    return;
  }

  const demoPasswordHash = await hashPassword('MetroCare@2026!');
  const roles = await RoleModel.find().lean();
  const roleMap = new Map<RoleCode, typeof roles[number]['_id']>(
    roles.map((r) => [r.code as RoleCode, r._id])
  );

  // 1. Departments
  const [cardiology, internalMed, diagnostics] = await DepartmentModel.create([
    { code: 'CARD', name: 'Cardiology', location: 'Tower A, Floor 3', contactExtension: '4100' },
    { code: 'INTM', name: 'Internal Medicine', location: 'Tower A, Floor 2', contactExtension: '4200' },
    { code: 'DIAG', name: 'Clinical Diagnostics', location: 'Tower B, Floor 1', contactExtension: '4300' }
  ]);

  // 2. All 7 Role Demo Accounts
  const [_adminUser, docUser, nurseUser, recepUser, labUser, pharmUser, acctUser] =
    await UserModel.create([
      {
        username: 'admin',
        email: 'admin@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Victoria',
        lastName: 'Sterling',
        roleId: roleMap.get(ROLE_CODES.ADMIN),
        isActive: true
      },
      {
        username: 'dr.patel',
        email: 'patel@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Aarav',
        lastName: 'Patel',
        roleId: roleMap.get(ROLE_CODES.DOCTOR),
        departmentId: cardiology._id,
        isActive: true
      },
      {
        username: 'nurse.claire',
        email: 'claire@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Claire',
        lastName: 'Bennett',
        roleId: roleMap.get(ROLE_CODES.NURSE),
        departmentId: cardiology._id,
        isActive: true
      },
      {
        username: 'reception',
        email: 'reception@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Hannah',
        lastName: 'Morales',
        roleId: roleMap.get(ROLE_CODES.RECEPTIONIST),
        departmentId: internalMed._id,
        isActive: true
      },
      {
        username: 'labstaff',
        email: 'lab@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Daniel',
        lastName: 'Okafor',
        roleId: roleMap.get(ROLE_CODES.LAB_STAFF),
        departmentId: diagnostics._id,
        isActive: true
      },
      {
        username: 'pharmacist',
        email: 'pharmacy@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Sophia',
        lastName: 'Alvarez',
        roleId: roleMap.get(ROLE_CODES.PHARMACIST),
        departmentId: internalMed._id,
        isActive: true
      },
      {
        username: 'accountant',
        email: 'finance@metrocare.hms',
        passwordHash: demoPasswordHash,
        firstName: 'Marcus',
        lastName: 'Reid',
        roleId: roleMap.get(ROLE_CODES.ACCOUNTANT),
        departmentId: internalMed._id,
        isActive: true
      }
    ]);

  // 3. Doctor Profile
  const doctor = await DoctorModel.create({
    doctorCode: 'DOC-0001',
    userId: docUser._id,
    departmentId: cardiology._id,
    licenseNumber: 'MD-CARD-2026-01',
    specialization: 'Interventional Cardiology',
    qualifications: ['MD', 'FACC'],
    experienceYears: 12,
    consultationFee: 160
  });

  // 4. Synthetic Patients
  const [pat1, pat2] = await PatientModel.create([
    {
      patientId: 'PAT-2026-000001',
      firstName: 'Arthur',
      lastName: 'Pendleton',
      dateOfBirth: new Date('1974-06-18'),
      gender: 'Male',
      bloodGroup: 'A+',
      contactNumber: '+1-555-201-4401',
      email: 'arthur.pendleton@example.test',
      address: { street: '412 Oak Avenue', city: 'Springfield' },
      emergencyContact: { name: 'Margaret Pendleton', relationship: 'Spouse', phone: '+1-555-201-4402' },
      medicalOverview: { allergies: ['Penicillin'], chronicConditions: ['Hypertension'] },
      registeredBy: recepUser._id
    },
    {
      patientId: 'PAT-2026-000002',
      firstName: 'Nadia',
      lastName: 'Kowalski',
      dateOfBirth: new Date('1991-09-29'),
      gender: 'Female',
      bloodGroup: 'O-',
      contactNumber: '+1-555-201-5501',
      email: 'nadia.kowalski@example.test',
      address: { street: '89 Cedar Lane', city: 'Springfield' },
      emergencyContact: { name: 'Tomasz Kowalski', relationship: 'Brother', phone: '+1-555-201-5502' },
      medicalOverview: { allergies: [], chronicConditions: [] },
      registeredBy: recepUser._id
    }
  ]);

  // 5. Wards, Beds & Active Admission
  const icuWard = await WardModel.create({
    code: 'CICU',
    name: 'Cardiac Intensive Care',
    type: 'ICU',
    departmentId: cardiology._id,
    floor: 'Floor 3',
    dailyRate: 480
  });
  const [bed1] = await BedModel.create([
    { wardId: icuWard._id, bedNumber: 'CICU-01', status: 'Occupied' },
    { wardId: icuWard._id, bedNumber: 'CICU-02', status: 'Available' },
    { wardId: icuWard._id, bedNumber: 'CICU-03', status: 'Available' }
  ]);

  const admission = await AdmissionModel.create({
    admissionNumber: 'ADM-2026-000001',
    patientId: pat1._id,
    admittingDoctorId: doctor._id,
    assignedNurseIds: [nurseUser._id],
    departmentId: cardiology._id,
    wardId: icuWard._id,
    bedId: bed1._id,
    admissionReason: 'Telemetry monitoring for atrial fibrillation',
    status: 'Admitted',
    dailyRateSnapshot: 480,
    admittedBy: recepUser._id
  });
  bed1.currentAdmissionId = admission._id as never;
  await bed1.save();

  // 6. Appointment, EMR, Lab & Pharmacy
  const today10 = new Date();
  today10.setUTCHours(10, 0, 0, 0);
  const today1030 = new Date(today10.getTime() + 30 * 60_000);

  const appt = await AppointmentModel.create({
    appointmentNumber: 'APT-2026-000001',
    patientId: pat2._id,
    doctorId: doctor._id,
    departmentId: cardiology._id,
    scheduledStart: today10,
    scheduledEnd: today1030,
    visitType: 'Consultation',
    reason: 'Preventive cardiac screening',
    status: 'Completed',
    consultationFeeSnapshot: 160,
    isBilled: true,
    createdBy: recepUser._id
  });

  const emr = await MedicalRecordModel.create({
    recordNumber: 'EMR-2026-000001',
    patientId: pat2._id,
    doctorId: doctor._id,
    appointmentId: appt._id,
    chiefComplaint: 'Routine preventive cardiac evaluation',
    vitals: { bloodPressure: '118/76', heartRate: 68, temperatureC: 36.7, spo2: 99 },
    diagnoses: [{ code: 'Z01.810', description: 'Pre-procedural cardiovascular exam', type: 'Primary' }],
    treatmentPlan: 'Lipid panel screening and annual follow-up'
  });

  const lipidTest = await LaboratoryTestModel.create({
    testCode: 'LIPID',
    name: 'Comprehensive Lipid Panel',
    category: 'Biochemistry',
    specimenType: 'Serum',
    price: 65,
    turnaroundHours: 12
  });

  const labReq = await LabRequestModel.create({
    requestNumber: 'LAB-2026-000001',
    patientId: pat2._id,
    doctorId: doctor._id,
    medicalRecordId: emr._id,
    testId: lipidTest._id,
    priceSnapshot: 65,
    priority: 'Routine',
    status: 'Verified',
    sampleId: 'SMP-2026-000001',
    sampleCollectedAt: new Date(),
    sampleCollectedBy: labUser._id,
    isBilled: true
  });

  await LabResultModel.create({
    labRequestId: labReq._id,
    patientId: pat2._id,
    parameters: [
      { parameterName: 'Total Cholesterol', value: '182', unit: 'mg/dL', referenceRange: '< 200', flag: 'Normal' },
      { parameterName: 'LDL', value: '98', unit: 'mg/dL', referenceRange: '< 100', flag: 'Normal' }
    ],
    interpretation: 'Optimal lipid profile',
    enteredBy: labUser._id,
    verifiedBy: labUser._id,
    verifiedAt: new Date(),
    isVerified: true
  });

  const category = await MedicineCategoryModel.create({ name: 'Cardiovascular' });
  const supplier = await SupplierModel.create({
    code: 'SUP-01',
    name: 'MedLine Pharma Distribution',
    phone: '+1-555-900-1000'
  });
  const medicine = await MedicineModel.create({
    sku: 'ATOR-20',
    name: 'Lipitor',
    genericName: 'Atorvastatin',
    categoryId: category._id,
    supplierId: supplier._id,
    dosageForm: 'Tablet',
    strength: '20mg',
    batchNumber: 'B-2027-441',
    expiryDate: new Date('2028-11-30'),
    unitPrice: 2.5,
    stockQuantity: 180,
    reorderLevel: 30
  });

  await PrescriptionModel.create({
    prescriptionNumber: 'RX-2026-000001',
    patientId: pat1._id,
    doctorId: doctor._id,
    medicalRecordId: emr._id,
    items: [
      {
        medicineId: medicine._id,
        medicineNameSnapshot: 'Atorvastatin 20mg',
        dosage: '20mg',
        frequency: 'Once nightly',
        durationDays: 30,
        quantityPrescribed: 30,
        quantityDispensed: 0,
        unitPriceSnapshot: 2.5
      }
    ],
    status: 'Pending'
  });

  await StockMovementModel.create({
    medicineId: medicine._id,
    movementType: 'Purchase',
    quantityDelta: 180,
    previousStock: 0,
    newStock: 180,
    unitPriceSnapshot: 2.5,
    batchNumber: medicine.batchNumber,
    supplierId: supplier._id,
    reason: 'Initial pharmacy opening balance',
    performedBy: pharmUser._id
  });

  // 7. Invoice & Payment
  const invoice = await InvoiceModel.create({
    invoiceNumber: 'INV-2026-000001',
    patientId: pat2._id,
    dueDate: new Date(Date.now() + 14 * 86400_000),
    subtotal: 225,
    discountAmount: 0,
    taxRate: 0,
    taxAmount: 0,
    totalAmount: 225,
    paidAmount: 225,
    balanceAmount: 0,
    paymentStatus: 'Paid',
    createdBy: acctUser._id
  });

  await InvoiceItemModel.create([
    {
      invoiceId: invoice._id,
      chargeType: 'Consultation',
      referenceModel: 'Appointment',
      referenceId: appt._id,
      description: 'Consultation (APT-2026-000001)',
      quantity: 1,
      unitPrice: 160,
      lineTotal: 160
    },
    {
      invoiceId: invoice._id,
      chargeType: 'Laboratory',
      referenceModel: 'LabRequest',
      referenceId: labReq._id,
      description: 'Lab: Comprehensive Lipid Panel (LAB-2026-000001)',
      quantity: 1,
      unitPrice: 65,
      lineTotal: 65
    }
  ]);

  await PaymentModel.create({
    receiptNumber: 'RCP-2026-000001',
    invoiceId: invoice._id,
    patientId: pat2._id,
    amount: 225,
    type: 'Payment',
    paymentMethod: 'Card',
    transactionReference: 'DEMO-CARD-8841',
    recordedBy: acctUser._id
  });

  // 8. Employees
  await EmployeeModel.create([
    {
      employeeCode: 'EMP-2026-0001',
      userId: nurseUser._id,
      firstName: 'Claire',
      lastName: 'Bennett',
      email: 'claire@metrocare.hms',
      phone: '+1-555-300-0011',
      departmentId: cardiology._id,
      jobTitle: 'Senior ICU Nurse',
      hireDate: new Date('2023-04-01')
    },
    {
      employeeCode: 'EMP-2026-0002',
      userId: labUser._id,
      firstName: 'Daniel',
      lastName: 'Okafor',
      email: 'lab@metrocare.hms',
      phone: '+1-555-300-0012',
      departmentId: diagnostics._id,
      jobTitle: 'Lead Clinical Lab Scientist',
      hireDate: new Date('2022-09-15')
    }
  ]);

  logger.info(
    { adminUsername: 'admin', rolesSeeded: 7 },
    'Synthetic MetroCare HMS demonstration dataset seeded successfully'
  );
}

if (require.main === module) {
  connectDatabase()
    .then(() => runDemoSeed())
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'Demo seed failed');
      process.exit(1);
    });
}
