import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { ROLE_CODES } from '../../constants/roles';
import { RoleModel } from '../../models/Role.model';
import { UserModel } from '../../models/User.model';
import { seedRolesAndPermissions } from '../../seeds/seedRolesAndPermissions';
import { hashPassword } from '../../utils/crypto';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from '../setup';

describe('Phase 10 — End-to-End 13-Step Clinical & Financial Hospital Workflow', () => {
  const app = createApp();
  const pass = 'WorkflowE2E@2026!';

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
      username: 'e2e_admin',
      email: 'e2e_admin@metrocare.hms',
      passwordHash: await hashPassword(pass),
      firstName: 'Hospital',
      lastName: 'Director',
      roleId: adminRole!._id,
      isActive: true
    });
  });

  it('executes complete 13-step clinical-to-billing workflow across all 7 roles + reports & staff', async () => {
    const login = async (identifier: string) => {
      const r = await request(app).post('/api/v1/auth/login').send({ identifier, password: pass });
      expect(r.status).toBe(200);
      return r.body.data.accessToken as string;
    };

    const adminToken = await login('e2e_admin');

    // Step 1: Admin provisions department, staff accounts (all roles), doctor profile, lab test & medicine stock
    const dept = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'PULM', name: 'Pulmonology' });
    const deptId = dept.body.data._id;

    const provision = async (username: string, roleCode: string) => {
      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username,
          email: `${username}@metrocare.hms`,
          password: pass,
          firstName: username,
          lastName: 'Staff',
          roleCode
        });
      expect(res.status).toBe(201);
      return res.body.data._id as string;
    };

    await provision('e2e_recep', ROLE_CODES.RECEPTIONIST);
    const docUid = await provision('e2e_doc', ROLE_CODES.DOCTOR);
    const nurseUid = await provision('e2e_nurse', ROLE_CODES.NURSE);
    await provision('e2e_lab', ROLE_CODES.LAB_STAFF);
    await provision('e2e_pharm', ROLE_CODES.PHARMACIST);
    await provision('e2e_acct', ROLE_CODES.ACCOUNTANT);

    const docProfile = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: docUid,
        departmentId: deptId,
        licenseNumber: 'MD-PULM-555',
        specialization: 'Pulmonology',
        consultationFee: 180
      });
    const doctorId = docProfile.body.data._id;

    // Register employee & log attendance + verify duplicate daily attendance is rejected
    const empRes = await request(app)
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: nurseUid,
        firstName: 'e2e_nurse',
        lastName: 'Staff',
        email: 'e2e_nurse@metrocare.hms',
        phone: '+1-555-3111',
        departmentId: deptId,
        jobTitle: 'Registered Nurse',
        hireDate: '2025-01-10'
      });
    expect(empRes.status).toBe(201);
    const empId = empRes.body.data._id;

    const att1 = await request(app)
      .post('/api/v1/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId, date: '2026-12-11', status: 'Present' });
    expect(att1.status).toBe(201);
    const attDup = await request(app)
      .post('/api/v1/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ employeeId: empId, date: '2026-12-11', status: 'Late' });
    expect(attDup.status).toBe(409);

    const recepToken = await login('e2e_recep');
    const docToken = await login('e2e_doc');
    const labToken = await login('e2e_lab');
    const pharmToken = await login('e2e_pharm');
    const acctToken = await login('e2e_acct');

    // Step 2: Receptionist registers patient
    const patRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        firstName: 'Liam',
        lastName: 'Mercer',
        dateOfBirth: '1982-02-14',
        gender: 'Male',
        contactNumber: '+1-555-7721',
        emergencyContact: { name: 'Grace Mercer', relationship: 'Wife', phone: '+1-555-7722' }
      });
    expect(patRes.status).toBe(201);
    const patientId = patRes.body.data._id;

    // Step 3: Receptionist books appointment -> status is immediately Confirmed
    const aptRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId,
        doctorId,
        scheduledStart: '2027-01-04T14:00:00.000Z',
        scheduledEnd: '2027-01-04T14:30:00.000Z',
        reason: 'Chronic wheezing evaluation'
      });
    expect(aptRes.status).toBe(201);
    expect(aptRes.body.data.status).toBe('Confirmed');
    const appointmentId = aptRes.body.data._id;

    // Step 2 (Check-In): Receptionist checks patient in -> auto-creates OPD-* Visit in Doctor's queue
    const checkInRes = await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ status: 'Checked In' });
    expect(checkInRes.status).toBe(200);
    expect(checkInRes.body.data.visit.visitNumber).toMatch(/^OPD-/);
    const visitId = checkInRes.body.data.visit._id as string;
    const visitNumber = checkInRes.body.data.visit.visitNumber as string;

    // Step 4: Doctor opens dashboard & sees checked-in patient in waiting queue
    const docDash = await request(app)
      .get('/api/v1/dashboards/summary')
      .set('Authorization', `Bearer ${docToken}`);
    expect(docDash.status).toBe(200);
    expect(docDash.body.data.checkedInQueue.length).toBe(1);
    expect(docDash.body.data.checkedInQueue[0].visitNumber).toBe(visitNumber);

    // Step 5: Doctor creates medical record (with symptoms, auto-linked to Visit)
    const emrRes = await request(app)
      .post('/api/v1/medical-records')
      .set('Authorization', `Bearer ${docToken}`)
      .send({
        patientId,
        appointmentId,
        chiefComplaint: 'Intermittent wheezing',
        symptoms: 'Shortness of breath at night and mild dry cough',
        diagnoses: [{ code: 'J45.909', description: 'Unspecified asthma' }],
        treatmentPlan: 'Spirometry lab + bronchodilator inhaler'
      });
    expect(emrRes.status).toBe(201);
    expect(String(emrRes.body.data.outpatientVisitId)).toBe(visitId);
    const medicalRecordId = emrRes.body.data._id;

    // Step 6: Doctor requests laboratory test
    const testRes = await request(app)
      .post('/api/v1/lab-tests')
      .set('Authorization', `Bearer ${labToken}`)
      .send({
        testCode: 'IGE',
        name: 'Serum IgE Panel',
        category: 'Immunology',
        specimenType: 'Serum',
        price: 70
      });
    const labReqRes = await request(app)
      .post('/api/v1/lab-requests')
      .set('Authorization', `Bearer ${docToken}`)
      .send({ patientId, testId: testRes.body.data._id, medicalRecordId });
    expect(labReqRes.status).toBe(201);
    const labRequestId = labReqRes.body.data._id;

    // Step 7: Lab staff enters and verifies result
    await request(app)
      .patch(`/api/v1/lab-requests/${labRequestId}/status`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({ status: 'Sample Collected' });
    await request(app)
      .post(`/api/v1/lab-requests/${labRequestId}/result`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({
        parameters: [{ parameterName: 'Total IgE', value: '240', unit: 'IU/mL', referenceRange: '<100', flag: 'High' }]
      });
    const verRes = await request(app)
      .patch(`/api/v1/lab-requests/${labRequestId}/verify`)
      .set('Authorization', `Bearer ${labToken}`);
    expect(verRes.status).toBe(200);

    // Step 8: Doctor reviews verified report
    const reportRes = await request(app)
      .get(`/api/v1/lab-requests/${labRequestId}/report`)
      .set('Authorization', `Bearer ${docToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.result.isVerified).toBe(true);

    // Step 9 & 10: Doctor creates prescription & Pharmacist processes/dispenses it
    const cat = await request(app)
      .post('/api/v1/pharmacy/categories')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ name: 'Respiratory' });
    const sup = await request(app)
      .post('/api/v1/pharmacy/suppliers')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ code: 'RESP-SUP', name: 'RespCare Supply', phone: '+1-555-6000' });
    const med = await request(app)
      .post('/api/v1/pharmacy/medicines')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({
        sku: 'ALBU-INH',
        name: 'Albuterol HFA',
        genericName: 'Albuterol',
        categoryId: cat.body.data._id,
        supplierId: sup.body.data._id,
        dosageForm: 'Inhaler',
        strength: '90mcg',
        batchNumber: 'INH-99',
        expiryDate: '2029-06-30',
        unitPrice: 40,
        stockQuantity: 25,
        reorderLevel: 5
      });
    const medId = med.body.data._id;

    const rxRes = await request(app)
      .post('/api/v1/prescriptions')
      .set('Authorization', `Bearer ${docToken}`)
      .send({
        patientId,
        medicalRecordId,
        items: [
          {
            medicineId: medId,
            medicineNameSnapshot: 'Albuterol HFA 90mcg',
            dosage: '2 puffs',
            frequency: 'PRN',
            durationDays: 30,
            quantityPrescribed: 2
          }
        ]
      });
    const rxId = rxRes.body.data._id;

    const dispRes = await request(app)
      .post(`/api/v1/pharmacy/prescriptions/${rxId}/dispense`)
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ dispenseItems: [{ itemIndex: 0, medicineId: medId, quantity: 2 }] });
    expect(dispRes.status).toBe(200);

    // Step 11 & 12: Accountant looks up unbilled charges by OPD-* Visit Number, generates invoice ($330), & settles payment
    const unbilledByVisit = await request(app)
      .get(`/api/v1/invoices/unbilled-charges/${visitNumber}`)
      .set('Authorization', `Bearer ${acctToken}`);
    expect(unbilledByVisit.status).toBe(200);
    expect(unbilledByVisit.body.data.charges.length).toBe(3);

    const invRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({
        patientId,
        outpatientVisitId: visitId,
        items: [
          { chargeType: 'Consultation', referenceModel: 'Appointment', referenceId: appointmentId },
          { chargeType: 'Laboratory', referenceModel: 'LabRequest', referenceId: labRequestId },
          { chargeType: 'Pharmacy', referenceModel: 'Prescription', referenceId: rxId }
        ]
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.totalAmount).toBe(330);

    const payRes = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${acctToken}`)
      .send({ invoiceId: invRes.body.data._id, amount: 330, paymentMethod: 'Card' });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.invoice.paymentStatus).toBe('Paid');

    // Step 8 Verification: Visit & Appointment auto-marked Completed + Full Journey Traceable
    const journeyRes = await request(app)
      .get(`/api/v1/outpatient-visits/${visitId}/journey`)
      .set('Authorization', `Bearer ${docToken}`);
    expect(journeyRes.status).toBe(200);
    expect(journeyRes.body.data.visit.status).toBe('Completed');
    expect(journeyRes.body.data.medicalRecords.length).toBe(1);
    expect(journeyRes.body.data.labRequests.length).toBe(1);
    expect(journeyRes.body.data.prescriptions.length).toBe(1);
    expect(journeyRes.body.data.invoices.length).toBe(1);
    expect(journeyRes.body.data.invoices[0].payments.length).toBe(1);

    // Step 13: Admin views real dashboard summary & reports + CSV export; Receptionist blocked from revenue report
    const adminDash = await request(app)
      .get('/api/v1/dashboards/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.kpis.totalPatients).toBe(1);
    expect(adminDash.body.data.kpis.totalRevenue).toBe(330);

    const revReport = await request(app)
      .get('/api/v1/reports/revenue')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(revReport.status).toBe(200);
    expect(revReport.body.data.summary.totalCollected).toBe(330);

    const csvExport = await request(app)
      .get('/api/v1/reports/revenue/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvExport.status).toBe(200);
    expect(csvExport.text).toContain('InvoiceNumber');

    // Unauthorized role cannot view financial report
    const recepRevDenied = await request(app)
      .get('/api/v1/reports/revenue')
      .set('Authorization', `Bearer ${recepToken}`);
    expect(recepRevDenied.status).toBe(403);
  });
});
