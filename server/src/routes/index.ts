import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../config/swagger';
import { dashboardRouter, reportRouter } from './analytics.routes';
import { appointmentRouter } from './appointment.routes';
import { auditRouter } from './audit.routes';
import { authRouter } from './auth.routes';
import { invoiceRouter, paymentRouter } from './billing.routes';
import { departmentRouter } from './department.routes';
import { doctorRouter } from './doctor.routes';
import { medicalRecordRouter, nursingNoteRouter, prescriptionRouter } from './emr.routes';
import { healthRouter } from './health.routes';
import { admissionRouter, bedRouter, outpatientRouter, wardRouter } from './inpatient.routes';
import { labRequestRouter, labTestRouter } from './lab.routes';
import { notificationRouter } from './notification.routes';
import { patientRouter } from './patient.routes';
import { pharmacyRouter } from './pharmacy.routes';
import { publicRouter } from './public.routes';
import { attendanceRouter, employeeRouter, leaveRouter } from './staff.routes';
import { roleRouter, userRouter } from './user.routes';

export const apiV1Router = Router();

apiV1Router.use('/health', healthRouter);
apiV1Router.use('/public', publicRouter);
apiV1Router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/users', userRouter);
apiV1Router.use('/roles', roleRouter);
apiV1Router.use('/audit-logs', auditRouter);
apiV1Router.use('/notifications', notificationRouter);

// Phase 05 — Core Hospital Modules
apiV1Router.use('/departments', departmentRouter);
apiV1Router.use('/patients', patientRouter);
apiV1Router.use('/doctors', doctorRouter);
apiV1Router.use('/appointments', appointmentRouter);
apiV1Router.use('/outpatient-visits', outpatientRouter);
apiV1Router.use('/wards', wardRouter);
apiV1Router.use('/beds', bedRouter);
apiV1Router.use('/admissions', admissionRouter);

// Phase 06 — Clinical Modules
apiV1Router.use('/medical-records', medicalRecordRouter);
apiV1Router.use('/nursing-notes', nursingNoteRouter);
apiV1Router.use('/prescriptions', prescriptionRouter);
apiV1Router.use('/lab-tests', labTestRouter);
apiV1Router.use('/lab-requests', labRequestRouter);

// Phase 07 — Pharmacy & Financial Modules
apiV1Router.use('/pharmacy', pharmacyRouter);
apiV1Router.use('/invoices', invoiceRouter);
apiV1Router.use('/payments', paymentRouter);

// Phase 08 & 09 — Staff, Role Dashboards & Reports
apiV1Router.use('/employees', employeeRouter);
apiV1Router.use('/attendance', attendanceRouter);
apiV1Router.use('/leaves', leaveRouter);
apiV1Router.use('/dashboards', dashboardRouter);
apiV1Router.use('/reports', reportRouter);
