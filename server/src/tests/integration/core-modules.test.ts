import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { ROLE_CODES } from '../../constants/roles';
import { RoleModel } from '../../models/Role.model';
import { UserModel } from '../../models/User.model';
import { seedRolesAndPermissions } from '../../seeds/seedRolesAndPermissions';
import { hashPassword } from '../../utils/crypto';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from '../setup';

describe('Phase 05 — Core Hospital Modules Integration', () => {
  const app = createApp();
  const pass = 'StrongPass@2026!';
  let adminToken = '';
  let receptionistToken = '';
  let doctorToken = '';
  let doctorId = '';
  let departmentId = '';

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
      username: 'admin1',
      email: 'admin1@metrocare.hms',
      passwordHash: await hashPassword(pass),
      firstName: 'Chief',
      lastName: 'Admin',
      roleId: adminRole!._id,
      isActive: true
    });

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin1', password: pass });
    adminToken = adminLogin.body.data.accessToken;

    // Create Department
    const deptRes = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'CARD', name: 'Cardiology', location: 'Tower A, Floor 3' });
    expect(deptRes.status).toBe(201);
    departmentId = deptRes.body.data._id;

    // Create Receptionist & Doctor users
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'recep1',
        email: 'recep1@metrocare.hms',
        password: pass,
        firstName: 'Maya',
        lastName: 'Frontdesk',
        roleCode: ROLE_CODES.RECEPTIONIST
      });

    const docUserRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'dr_chen',
        email: 'chen@metrocare.hms',
        password: pass,
        firstName: 'Lin',
        lastName: 'Chen',
        roleCode: ROLE_CODES.DOCTOR
      });

    const docRes = await request(app)
      .post('/api/v1/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: docUserRes.body.data._id,
        departmentId,
        licenseNumber: 'MD-CARD-9910',
        specialization: 'Cardiology',
        consultationFee: 150
      });
    expect(docRes.status).toBe(201);
    doctorId = docRes.body.data._id;

    const recepLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'recep1', password: pass });
    receptionistToken = recepLogin.body.data.accessToken;

    const docLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'dr_chen', password: pass });
    doctorToken = docLogin.body.data.accessToken;
  });

  it('registers patients, prevents conflicting doctor appointments, and enforces single active bed allocation', async () => {
    // 1. Register two patients as Receptionist
    const pat1Res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1985-05-15',
        gender: 'Male',
        bloodGroup: 'O+',
        contactNumber: '+1-555-0101',
        emergencyContact: { name: 'Jane Doe', relationship: 'Spouse', phone: '+1-555-0102' }
      });
    expect(pat1Res.status).toBe(201);
    expect(pat1Res.body.data.patientId).toMatch(/^PAT-\d{4}-\d{6}$/);
    const pat1Id = pat1Res.body.data._id;

    const pat2Res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        firstName: 'Alice',
        lastName: 'Smith',
        dateOfBirth: '1990-08-22',
        gender: 'Female',
        contactNumber: '+1-555-0201',
        emergencyContact: { name: 'Bob Smith', relationship: 'Brother', phone: '+1-555-0202' }
      });
    expect(pat2Res.status).toBe(201);
    const pat2Id = pat2Res.body.data._id;

    // 2. Book appointment on a Monday within 09:00-17:00 UTC (2027-01-04 is a Monday)
    const startIso = '2027-01-04T10:00:00.000Z';
    const endIso = '2027-01-04T10:30:00.000Z';

    const apt1Res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        patientId: pat1Id,
        doctorId,
        scheduledStart: startIso,
        scheduledEnd: endIso,
        reason: 'Annual cardiac checkup'
      });
    expect(apt1Res.status).toBe(201);
    const apt1Id = apt1Res.body.data._id;

    // Attempting to double-book the exact same doctor slot must fail with 409 SLOT_CONFLICT
    const conflictRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        patientId: pat2Id,
        doctorId,
        scheduledStart: startIso,
        scheduledEnd: endIso,
        reason: 'Chest discomfort'
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('SLOT_CONFLICT');

    // Doctor sees ONLY patients booked/assigned to them (pat1 yes, unassigned pat2 blocked 403)
    const docPatientsList = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(docPatientsList.status).toBe(200);
    expect(docPatientsList.body.data.length).toBe(1);
    expect(docPatientsList.body.data[0]._id).toBe(pat1Id);

    const docAllowedPat = await request(app)
      .get(`/api/v1/patients/${pat1Id}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(docAllowedPat.status).toBe(200);

    const docDeniedPat = await request(app)
      .get(`/api/v1/patients/${pat2Id}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(docDeniedPat.status).toBe(403);

    // Doctor sees own appointment and advances status to Completed
    const docApts = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(docApts.status).toBe(200);
    expect(docApts.body.data.length).toBe(1);

    for (const nextStatus of ['Confirmed', 'Checked In', 'In Progress', 'Completed']) {
      const stRes = await request(app)
        .patch(`/api/v1/appointments/${apt1Id}/status`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ status: nextStatus });
      expect(stRes.status).toBe(200);
      expect(stRes.body.data.status).toBe(nextStatus);
    }

    // 3. Ward, Bed & Atomic Admission exclusivity test
    const wardRes = await request(app)
      .post('/api/v1/wards')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'CICU',
        name: 'Cardiac ICU',
        type: 'ICU',
        departmentId,
        dailyRate: 450
      });
    expect(wardRes.status).toBe(201);
    const wardId = wardRes.body.data._id;

    const bedRes = await request(app)
      .post('/api/v1/beds')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ wardId, bedNumber: 'CICU-01' });
    expect(bedRes.status).toBe(201);
    const bedId = bedRes.body.data._id;

    const adm1Res = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        patientId: pat1Id,
        admittingDoctorId: doctorId,
        wardId,
        bedId,
        admissionReason: 'Post-angioplasty observation'
      });
    expect(adm1Res.status).toBe(201);
    const adm1Id = adm1Res.body.data._id;

    // Second patient cannot take the occupied bed
    const dupBedRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        patientId: pat2Id,
        admittingDoctorId: doctorId,
        wardId,
        bedId,
        admissionReason: 'Telemetry monitoring'
      });
    expect(dupBedRes.status).toBe(409);
    expect(dupBedRes.body.error.code).toBe('BED_OCCUPIED');

    // Discharging patient 1 releases the bed, allowing patient 2 to be admitted
    const dischargeRes = await request(app)
      .post(`/api/v1/admissions/${adm1Id}/discharge`)
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({ dischargeSummary: 'Stable vitals; discharged with follow-up in 2 weeks.' });
    expect(dischargeRes.status).toBe(200);

    const adm2Res = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${receptionistToken}`)
      .send({
        patientId: pat2Id,
        admittingDoctorId: doctorId,
        wardId,
        bedId,
        admissionReason: 'Telemetry monitoring'
      });
    expect(adm2Res.status).toBe(201);

    // 4. Public Live Hospital Support Assistant returns live doctors, booking steps & hotline
    const askDocs = await request(app)
      .post('/api/v1/public/assistant')
      .send({ message: 'Show me all specialist doctors' });
    expect(askDocs.status).toBe(200);
    expect(askDocs.body.data.reply).toContain('Cardiology');

    const askCall = await request(app)
      .post('/api/v1/public/assistant')
      .send({ message: 'call center hotline number' });
    expect(askCall.status).toBe(200);
    expect(askCall.body.data.reply).toContain('+94 11 269 1111');
  });
});
