import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { ROLE_CODES } from '../../constants/roles';
import { RoleModel } from '../../models/Role.model';
import { UserModel } from '../../models/User.model';
import { seedRolesAndPermissions } from '../../seeds/seedRolesAndPermissions';
import { hashPassword } from '../../utils/crypto';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from '../setup';

describe('Phase 07 — Pharmacy Inventory & Server-Priced Billing Integration', () => {
  const app = createApp();
  const pass = 'FinancePass@2026!';
  let adminToken = '';
  let doctorToken = '';
  let pharmToken = '';
  let acctToken = '';
  let recepToken = '';
  let doctorId = '';
  let patientId = '';

  beforeAll(async () => {
    await connectTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    await seedRolesAndPermissions();

    const adminRole = await RoleModel.findOne({ code: ROLE_CODES.ADMIN });
    await UserModel.create({
      username: 'admin_pb',
      email: 'admin_pb@metrocare.hms',
      passwordHash: await hashPassword(pass),
      firstName: 'Admin',
      lastName: 'PB',
      roleId: adminRole!._id,
      isActive: true
    });

    const loginAs = async (identifier: string) => {
      const r = await request(app).post('/api/v1/auth/login').send({ identifier, password: pass });
      return r.body.data.accessToken as string;
    };

    adminToken = await loginAs('admin_pb');

    const deptRes = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'GENM', name: 'General Medicine' });

    const createUser = async (username: string, roleCode: string) => {
      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username,
          email: `${username}@metrocare.hms`,
          password: pass,
          firstName: username,
          lastName: 'User',
          roleCode
        });
      return res.body.data._id as string;
    };

    const docUserId = await createUser('doc_pb', ROLE_CODES.DOCTOR);
    await createUser('pharm_pb', ROLE_CODES.PHARMACIST);
    await createUser('acct_pb', ROLE_CODES.ACCOUNTANT);
    await createUser('recep_pb', ROLE_CODES.RECEPTIONIST);

    const docRes = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: docUserId,
        departmentId: deptRes.body.data._id,
        licenseNumber: 'MD-PB-7710',
        specialization: 'Family Medicine',
        consultationFee: 150
      });
    doctorId = docRes.body.data._id;

    doctorToken = await loginAs('doc_pb');
    pharmToken = await loginAs('pharm_pb');
    acctToken = await loginAs('acct_pb');
    recepToken = await loginAs('recep_pb');

    const patRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        firstName: 'Elena',
        lastName: 'Rostova',
        dateOfBirth: '1988-11-04',
        gender: 'Female',
        contactNumber: '+1-555-9901',
        emergencyContact: { name: 'Viktor', relationship: 'Brother', phone: '+1-555-9902' }
      });
    patientId = patRes.body.data._id;
  });

  it('enforces expiry/stock guards on dispensing and calculates invoice totals & partial payments authoritatively', async () => {
    // 1. Setup Pharmacy Category, Supplier, Valid Medicine, and Expired Medicine
    const catRes = await request(app)
      .post('/api/v1/pharmacy/categories')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ name: 'Antibiotics' });
    const supRes = await request(app)
      .post('/api/v1/pharmacy/suppliers')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ code: 'MEDS1', name: 'Global Pharma', phone: '+1-555-7000' });

    const validMedRes = await request(app)
      .post('/api/v1/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({
        sku: 'AMOX-500',
        name: 'Amoxil',
        genericName: 'Amoxicillin',
        categoryId: catRes.body.data._id,
        supplierId: supRes.body.data._id,
        dosageForm: 'Capsule',
        strength: '500mg',
        batchNumber: 'B-2027-A',
        expiryDate: '2029-12-31',
        unitPrice: 12.5,
        stockQuantity: 10,
        reorderLevel: 5
      });
    expect(validMedRes.status).toBe(201);
    const validMedId = validMedRes.body.data._id;

    const expiredMedRes = await request(app)
      .post('/api/v1/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({
        sku: 'EXP-100',
        name: 'Old Antibiotic',
        genericName: 'ExpiredDrug',
        categoryId: catRes.body.data._id,
        supplierId: supRes.body.data._id,
        dosageForm: 'Tablet',
        strength: '100mg',
        batchNumber: 'B-2019-X',
        expiryDate: '2020-01-01',
        unitPrice: 5,
        stockQuantity: 50,
        reorderLevel: 5
      });
    expect(expiredMedRes.status).toBe(201);
    const expiredMedId = expiredMedRes.body.data._id;

    // Negative stock adjustment must fail
    const badAdj = await request(app)
      .post(`/api/v1/pharmacy/medicines/${validMedId}/stock-adjustment`)
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ movementType: 'Damaged', quantityDelta: -25, reason: 'Broken vials' });
    expect(badAdj.status).toBe(409);

    // 2. Book appointment ($150), create EMR, issue Rx (qty 6), and order Lab test ($55)
    const aptRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId,
        doctorId,
        scheduledStart: '2027-01-04T11:00:00.000Z',
        scheduledEnd: '2027-01-04T11:30:00.000Z',
        reason: 'Sinus infection'
      });
    expect(aptRes.status).toBe(201);
    const appointmentId = aptRes.body.data._id;

    const emrRes = await request(app)
      .post('/api/v1/medical-records')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        patientId,
        appointmentId,
        chiefComplaint: 'Sinus congestion',
        diagnoses: [{ code: 'J01.9', description: 'Acute sinusitis' }]
      });
    const emrId = emrRes.body.data._id;

    const rxRes = await request(app)
      .post('/api/v1/prescriptions')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        patientId,
        medicalRecordId: emrId,
        items: [
          {
            medicineId: validMedId,
            medicineNameSnapshot: 'Amoxil 500mg',
            dosage: '500mg',
            frequency: 'BID',
            durationDays: 3,
            quantityPrescribed: 6
          }
        ]
      });
    expect(rxRes.status).toBe(201);
    const rxId = rxRes.body.data._id;

    // Dispensing expired medicine MUST fail
    const expDispense = await request(app)
      .post(`/api/v1/pharmacy/prescriptions/${rxId}/dispense`)
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ dispenseItems: [{ itemIndex: 0, medicineId: expiredMedId, quantity: 6 }] });
    expect(expDispense.status).toBe(409);
    expect(expDispense.body.error.code).toBe('MEDICINE_EXPIRED');

    // Dispensing valid medicine succeeds atomically (10 -> 4 stock, triggers low-stock alert <= 5)
    const okDispense = await request(app)
      .post(`/api/v1/pharmacy/prescriptions/${rxId}/dispense`)
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ dispenseItems: [{ itemIndex: 0, medicineId: validMedId, quantity: 6 }] });
    expect(okDispense.status).toBe(200);
    expect(okDispense.body.data.status).toBe('Dispensed');

    const labTestRes = await request(app)
      .post('/api/v1/lab-tests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        testCode: 'CRP',
        name: 'C-Reactive Protein',
        category: 'Biochemistry',
        specimenType: 'Serum',
        price: 55
      });
    const labReqRes = await request(app)
      .post('/api/v1/lab-requests')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ patientId, testId: labTestRes.body.data._id, medicalRecordId: emrId });
    const labReqId = labReqRes.body.data._id;

    // 3. Accountant generates invoice: $150 consult + $55 lab + (6 * $12.50 = $75) pharmacy = $280
    const invRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({
        patientId,
        items: [
          { chargeType: 'Consultation', referenceModel: 'Appointment', referenceId: appointmentId, manualUnitPrice: 1 },
          { chargeType: 'Laboratory', referenceModel: 'LabRequest', referenceId: labReqId, manualUnitPrice: 1 },
          { chargeType: 'Pharmacy', referenceModel: 'Prescription', referenceId: rxId, manualUnitPrice: 1 }
        ]
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.subtotal).toBe(280);
    expect(invRes.body.data.totalAmount).toBe(280);
    expect(invRes.body.data.balanceAmount).toBe(280);
    const invoiceId = invRes.body.data._id;

    // Partial payment $100 -> Partially Paid, balance $180
    const pay1 = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({ invoiceId, amount: 100, paymentMethod: 'Card', transactionReference: 'AUTH-100' });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.invoice.paymentStatus).toBe('Partially Paid');
    expect(pay1.body.data.invoice.balanceAmount).toBe(180);

    // Overpayment $200 must be rejected
    const overpay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({ invoiceId, amount: 200, paymentMethod: 'Cash' });
    expect(overpay.status).toBe(400);

    // Remaining $180 settles invoice cleanly to Paid
    const pay2 = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({ invoiceId, amount: 180, paymentMethod: 'Bank Transfer' });
    expect(pay2.status).toBe(201);
    expect(pay2.body.data.invoice.paymentStatus).toBe('Paid');
    expect(pay2.body.data.invoice.balanceAmount).toBe(0);

    // 4. Patient Portal Online Payment -> Accountant Verification workflow
    const regPatientRes = await request(app)
      .post('/api/v1/auth/register-patient')
      .send({
        username: 'portalpayer',
        email: 'portalpayer@example.com',
        password: 'Patient@2026!',
        firstName: 'Portal',
        lastName: 'Payer',
        dateOfBirth: '1994-03-15',
        gender: 'Male',
        contactNumber: '+94 77 555 8899',
        emergencyContact: { name: 'Kin', relationship: 'Sibling', phone: '+94 77 111 2222' }
      });
    expect(regPatientRes.status).toBe(201);
    const portalPatientToken = regPatientRes.body.data.accessToken as string;
    const portalPatientId = regPatientRes.body.data.user.patientId as string;

    // Accountant generates manual service invoice ($120) for portal patient
    const portalInvRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({
        patientId: portalPatientId,
        items: [
          {
            chargeType: 'Other',
            referenceModel: 'Manual',
            description: 'Outpatient Service Package',
            quantity: 1,
            manualUnitPrice: 120
          }
        ]
      });
    expect(portalInvRes.status).toBe(201);
    const portalInvoiceId = portalInvRes.body.data._id;

    // Patient submits online payment from Patient Dashboard
    const submitRes = await request(app)
      .post('/api/v1/payments/patient-submit')
      .set('Authorization', `Bearer ${portalPatientToken}`)
      .send({
        invoiceId: portalInvoiceId,
        amount: 120,
        paymentMethod: 'Bank Transfer',
        transactionReference: 'BOC-2026-998877'
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.data.verificationStatus).toBe('Pending Verification');
    const pendingPaymentId = submitRes.body.data._id;

    // Invoice MUST still be Pending until Accountant verifies
    const invBeforeVerify = await request(app)
      .get(`/api/v1/invoices/${portalInvoiceId}`)
      .set('Authorization', `Bearer ${portalPatientToken}`);
    expect(invBeforeVerify.status).toBe(200);
    expect(invBeforeVerify.body.data.paymentStatus).toBe('Pending');
    expect(invBeforeVerify.body.data.balanceAmount).toBe(120);

    // Patient MUST be blocked from approving their own payment
    const selfApproveDenied = await request(app)
      .patch(`/api/v1/payments/${pendingPaymentId}/verify`)
      .set('Authorization', `Bearer ${portalPatientToken}`)
      .send({ decision: 'Approve' });
    expect(selfApproveDenied.status).toBe(403);

    // Accountant verifies & approves -> Invoice settles to Paid
    const verifyRes = await request(app)
      .patch(`/api/v1/payments/${pendingPaymentId}/verify`)
      .set('Authorization', `Bearer ${acctToken}`)
      .send({ decision: 'Approve' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.verificationStatus).toBe('Verified');
    expect(verifyRes.body.data.invoice.paymentStatus).toBe('Paid');
    expect(verifyRes.body.data.invoice.balanceAmount).toBe(0);
  });
});
