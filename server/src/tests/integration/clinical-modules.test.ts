import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { ROLE_CODES } from '../../constants/roles';
import { RoleModel } from '../../models/Role.model';
import { UserModel } from '../../models/User.model';
import { seedRolesAndPermissions } from '../../seeds/seedRolesAndPermissions';
import { hashPassword } from '../../utils/crypto';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from '../setup';

describe('Phase 06 — Clinical EMR, Prescriptions & Laboratory Integration', () => {
  const app = createApp();
  const pass = 'ClinicalPass@2026!';
  let adminToken = '';
  let doctorToken = '';
  let nurseToken = '';
  let labToken = '';
  let recepToken = '';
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
      username: 'admin_c',
      email: 'admin_c@metrocare.hms',
      passwordHash: await hashPassword(pass),
      firstName: 'Admin',
      lastName: 'Lead',
      roleId: adminRole!._id,
      isActive: true
    });

    const aLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin_c', password: pass });
    adminToken = aLogin.body.data.accessToken;

    const deptRes = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'INTM', name: 'Internal Medicine' });

    const createRoleUser = async (username: string, roleCode: string) => {
      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username,
          email: `${username}@metrocare.hms`,
          password: pass,
          firstName: username,
          lastName: 'Tester',
          roleCode
        });
      return res.body.data._id as string;
    };

    const docUserId = await createRoleUser('doc_emr', ROLE_CODES.DOCTOR);
    await createRoleUser('nurse_emr', ROLE_CODES.NURSE);
    await createRoleUser('lab_tech', ROLE_CODES.LAB_STAFF);
    await createRoleUser('recep_emr', ROLE_CODES.RECEPTIONIST);

    await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: docUserId,
        departmentId: deptRes.body.data._id,
        licenseNumber: 'MD-INTM-4421',
        specialization: 'Internal Medicine',
        consultationFee: 120
      });

    const loginAs = async (identifier: string) => {
      const r = await request(app).post('/api/v1/auth/login').send({ identifier, password: pass });
      return r.body.data.accessToken as string;
    };

    doctorToken = await loginAs('doc_emr');
    nurseToken = await loginAs('nurse_emr');
    labToken = await loginAs('lab_tech');
    recepToken = await loginAs('recep_emr');

    const patRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        firstName: 'Marcus',
        lastName: 'Vance',
        dateOfBirth: '1979-03-11',
        gender: 'Male',
        contactNumber: '+1-555-8811',
        emergencyContact: { name: 'Clara Vance', relationship: 'Wife', phone: '+1-555-8812' }
      });
    patientId = patRes.body.data._id;
  });

  it('enforces clinical RBAC, EMR append-only amendments, lab verification, and doctor notifications', async () => {
    // 1. Receptionist MUST be blocked from accessing or creating EMR
    const recepDenied = await request(app)
      .get('/api/v1/medical-records')
      .set('Authorization', `Bearer ${recepToken}`);
    expect(recepDenied.status).toBe(403);

    // 2. Doctor creates EMR consultation and appends a versioned amendment
    const emrRes = await request(app)
      .post('/api/v1/medical-records')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        patientId,
        chiefComplaint: 'Fatigue and mild dyspnea',
        vitals: { bloodPressure: '128/82', heartRate: 84, temperatureC: 37.1, spo2: 98 },
        diagnoses: [{ code: 'D64.9', description: 'Suspected anemia', type: 'Primary' }],
        treatmentPlan: 'Order CBC panel'
      });
    expect(emrRes.status).toBe(201);
    const emrId = emrRes.body.data._id;
    expect(emrRes.body.data.version).toBe(1);

    const amendRes = await request(app)
      .post(`/api/v1/medical-records/${emrId}/amend`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        reason: 'Lab confirmation received',
        changesSummary: 'Confirmed iron deficiency anemia; initiated ferrous sulfate',
        treatmentPlan: 'Ferrous sulfate 325mg daily for 30 days'
      });
    expect(amendRes.status).toBe(200);
    expect(amendRes.body.data.version).toBe(2);
    expect(amendRes.body.data.amendments).toHaveLength(1);

    // 3. Nurse records nursing observation (cannot create EMR diagnosis)
    const nurseEmrDenied = await request(app)
      .post('/api/v1/medical-records')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        patientId,
        chiefComplaint: 'Unauthorized attempt',
        diagnoses: [{ description: 'Test' }]
      });
    expect(nurseEmrDenied.status).toBe(403);

    const nurseNoteRes = await request(app)
      .post('/api/v1/nursing-notes')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        patientId,
        vitals: { bloodPressure: '124/80', heartRate: 78, spo2: 99 },
        observationNotes: 'Patient resting comfortably, tolerating oral fluids well.'
      });
    expect(nurseNoteRes.status).toBe(201);

    // 4. Lab workflow: Catalog -> Doctor orders -> Sample Collected -> Results -> Verify -> Doctor Notified
    const testRes = await request(app)
      .post('/api/v1/lab-tests')
      .set('Authorization', `Bearer ${labToken}`)
      .send({
        testCode: 'CBC',
        name: 'Complete Blood Count',
        category: 'Hematology',
        specimenType: 'Whole Blood',
        price: 55
      });
    expect(testRes.status).toBe(201);
    const testId = testRes.body.data._id;

    const reqRes = await request(app)
      .post('/api/v1/lab-requests')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ patientId, testId, medicalRecordId: emrId, priority: 'Urgent' });
    expect(reqRes.status).toBe(201);
    const labRequestId = reqRes.body.data._id;

    const sampleRes = await request(app)
      .patch(`/api/v1/lab-requests/${labRequestId}/status`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({ status: 'Sample Collected' });
    expect(sampleRes.status).toBe(200);
    expect(sampleRes.body.data.sampleId).toMatch(/^SMP-/);

    const resultRes = await request(app)
      .post(`/api/v1/lab-requests/${labRequestId}/result`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({
        parameters: [
          { parameterName: 'Hemoglobin', value: '10.4', unit: 'g/dL', referenceRange: '13.5-17.5', flag: 'Low' }
        ],
        interpretation: 'Mild microcytic anemia'
      });
    expect(resultRes.status).toBe(200);

    const verifyRes = await request(app)
      .patch(`/api/v1/lab-requests/${labRequestId}/verify`)
      .set('Authorization', `Bearer ${labToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.result.isVerified).toBe(true);

    // Doctor receives real-time notification about verified result
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBe(1);
    expect(notifRes.body.data.items[0].type).toBe('LAB_RESULT_READY');
  });
});
