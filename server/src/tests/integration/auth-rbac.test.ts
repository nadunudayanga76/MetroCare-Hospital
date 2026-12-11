import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { ROLE_CODES, RoleCode } from '../../constants/roles';
import { AuditLogModel } from '../../models/AuditLog.model';
import { RoleModel } from '../../models/Role.model';
import { UserModel } from '../../models/User.model';
import { seedRolesAndPermissions } from '../../seeds/seedRolesAndPermissions';
import { hashPassword } from '../../utils/crypto';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from '../setup';

function extractCookies(res: request.Response): {
  cookieHeader: string;
  csrfToken: string;
} {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const pairs = list.map((c: string) => c.split(';')[0]);
  const csrfPair = pairs.find((p: string) => p.startsWith('csrf_token='));
  const csrfToken = csrfPair ? decodeURIComponent(csrfPair.split('=')[1]) : '';
  return {
    cookieHeader: pairs.join('; '),
    csrfToken
  };
}

describe('Phase 04 — Authentication & 7-Role RBAC Integration', () => {
  const app = createApp();
  const strongPass = 'HmsAdmin@2026!';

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
      username: 'sysadmin',
      email: 'admin@metrocare.hms',
      passwordHash: await hashPassword(strongPass),
      firstName: 'System',
      lastName: 'Admin',
      roleId: adminRole!._id,
      isActive: true
    });
  });

  it('authenticates admin, rotates refresh token with CSRF, and detects token reuse', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'sysadmin', password: strongPass });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.user.roleCode).toBe(ROLE_CODES.ADMIN);

    const { cookieHeader, csrfToken } = extractCookies(loginRes);
    expect(csrfToken).toBeTruthy();

    // Missing CSRF should fail
    const noCsrfRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeader);
    expect(noCsrfRes.status).toBe(403);

    // Valid refresh rotates token
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const rotated = extractCookies(refreshRes);

    // Replaying the OLD refresh token triggers reuse detection & revokes the whole family
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfToken);
    expect(replayRes.status).toBe(401);

    // Even the newly rotated token in that same family is now revoked
    const postReplayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotated.cookieHeader)
      .set('X-CSRF-Token', rotated.csrfToken);
    expect(postReplayRes.status).toBe(401);

    const reuseAudit = await AuditLogModel.findOne({ action: 'AUTH_TOKEN_REUSE_DETECTED' });
    expect(reuseAudit).toBeTruthy();
  });

  it('locks account after 5 consecutive failed logins and supports password reset', async () => {
    for (let i = 0; i < 4; i++) {
      const failRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ identifier: 'admin@metrocare.hms', password: 'WrongPassword@1' });
      expect(failRes.status).toBe(401);
    }

    const fifthRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@metrocare.hms', password: 'WrongPassword@1' });
    expect(fifthRes.status).toBe(423);
    expect(fifthRes.body.error.code).toBe('ACCOUNT_LOCKED');

    // Forgot & reset password clears lockout and updates credentials
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'admin@metrocare.hms' });
    expect(forgotRes.status).toBe(200);
    const devToken = forgotRes.body.data.devResetToken;
    expect(devToken).toBeTruthy();

    const newPass = 'ResetAdmin@2026!';
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: devToken, newPassword: newPass });
    expect(resetRes.status).toBe(200);

    const relogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'admin@metrocare.hms', password: newPass });
    expect(relogin.status).toBe(200);
  });

  it('enforces RBAC across all 7 roles and blocks self-role escalation and last-admin deactivation', async () => {
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'sysadmin', password: strongPass });
    const adminToken = adminLogin.body.data.accessToken as string;
    const adminId = adminLogin.body.data.user.userId as string;

    // Admin cannot change own role or deactivate self
    const selfRoleRes = await request(app)
      .patch(`/api/v1/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleCode: ROLE_CODES.DOCTOR });
    expect(selfRoleRes.status).toBe(403);

    const selfDeactivateRes = await request(app)
      .patch(`/api/v1/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfDeactivateRes.status).toBe(403);

    // Create accounts for all remaining 6 roles and verify each authenticates & is blocked from admin endpoints
    const nonAdminRoles: RoleCode[] = [
      ROLE_CODES.DOCTOR,
      ROLE_CODES.NURSE,
      ROLE_CODES.RECEPTIONIST,
      ROLE_CODES.LAB_STAFF,
      ROLE_CODES.PHARMACIST,
      ROLE_CODES.ACCOUNTANT
    ];

    for (const roleCode of nonAdminRoles) {
      const uname = `user_${roleCode.toLowerCase()}`;
      const createRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: uname,
          email: `${uname}@metrocare.hms`,
          password: strongPass,
          firstName: roleCode,
          lastName: 'Staff',
          roleCode
        });
      expect(createRes.status).toBe(201);

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ identifier: uname, password: strongPass });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.roleCode).toBe(roleCode);

      const token = loginRes.body.data.accessToken as string;

      // Non-admin must be denied /users, /roles, and /audit-logs
      const usersDenied = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);
      expect(usersDenied.status).toBe(403);

      const rolesDenied = await request(app)
        .get('/api/v1/roles')
        .set('Authorization', `Bearer ${token}`);
      expect(rolesDenied.status).toBe(403);

      const auditDenied = await request(app)
        .get('/api/v1/audit-logs')
        .set('Authorization', `Bearer ${token}`);
      expect(auditDenied.status).toBe(403);
    }

    // Admin can view audit logs containing the RBAC denials
    const adminAuditRes = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAuditRes.status).toBe(200);
    expect(adminAuditRes.body.data.length).toBeGreaterThan(0);
  });

  it('allows public patient self-registration with strict Patient-only RBAC isolation', async () => {
    const regRes = await request(app)
      .post('/api/v1/auth/register-patient')
      .send({
        username: 'kavindu.patient',
        email: 'kavindu@example.com',
        password: 'Patient@2026!',
        firstName: 'Kavindu',
        lastName: 'Perera',
        dateOfBirth: '1997-05-14',
        gender: 'Male',
        bloodGroup: 'O+',
        contactNumber: '+94 77 123 4567',
        address: { city: 'Colombo' },
        emergencyContact: {
          name: 'Nimal Perera',
          relationship: 'Father',
          phone: '+94 77 987 6543'
        }
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.accessToken).toBeTruthy();
    expect(regRes.body.data.user.roleCode).toBe(ROLE_CODES.PATIENT);
    expect(regRes.body.data.user.patientCode).toMatch(/^PAT-/);
    expect(regRes.body.data.user.patientId).toBeTruthy();

    const patientToken = regRes.body.data.accessToken as string;

    // Duplicate username should be rejected cleanly with 409
    const dupRes = await request(app)
      .post('/api/v1/auth/register-patient')
      .send({
        username: 'kavindu.patient',
        email: 'other@example.com',
        password: 'Patient@2026!',
        firstName: 'Another',
        lastName: 'User',
        dateOfBirth: '1995-01-01',
        gender: 'Female',
        contactNumber: '+94 71 222 3333',
        emergencyContact: { name: 'A', relationship: 'Sibling', phone: '+94 71 444 5555' }
      });
    expect(dupRes.status).toBe(409);

    // Patient can access their own dashboard and browse doctors/departments
    const dashRes = await request(app)
      .get('/api/v1/dashboards/summary')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.role).toBe(ROLE_CODES.PATIENT);

    const apptsRes = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(apptsRes.status).toBe(200);

    // Patient must be strictly denied staff/admin endpoints
    const patientsListDenied = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(patientsListDenied.status).toBe(403);

    const usersDenied = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(usersDenied.status).toBe(403);

    const auditDenied = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(auditDenied.status).toBe(403);
  });
});
