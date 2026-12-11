import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { FullPageLoader } from '@/components/feedback/Feedback';
import { ProtectedRoute } from '@/components/guards/ProtectedRoute';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { NotFoundPage } from '@/pages/ForbiddenPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';

const RoleDashboardPage = lazy(() =>
  import('@/modules/dashboards/RoleDashboardPage').then((m) => ({ default: m.RoleDashboardPage }))
);
const PatientsPage = lazy(() =>
  import('@/modules/patients/PatientsPage').then((m) => ({ default: m.PatientsPage }))
);
const AppointmentsPage = lazy(() =>
  import('@/modules/appointments/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage }))
);
const MedicalRecordsPage = lazy(() =>
  import('@/modules/emr/MedicalRecordsPage').then((m) => ({ default: m.MedicalRecordsPage }))
);
const LaboratoryPage = lazy(() =>
  import('@/modules/laboratory/LaboratoryPage').then((m) => ({ default: m.LaboratoryPage }))
);
const PharmacyPage = lazy(() =>
  import('@/modules/pharmacy/PharmacyPage').then((m) => ({ default: m.PharmacyPage }))
);
const BillingPage = lazy(() =>
  import('@/modules/billing/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const InpatientPage = lazy(() =>
  import('@/modules/inpatient/InpatientPage').then((m) => ({ default: m.InpatientPage }))
);
const DoctorsPage = lazy(() =>
  import('@/modules/doctors/DoctorsPage').then((m) => ({ default: m.DoctorsPage }))
);
const DepartmentsPage = lazy(() =>
  import('@/modules/departments/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage }))
);
const StaffPage = lazy(() =>
  import('@/modules/staff/StaffPage').then((m) => ({ default: m.StaffPage }))
);
const ReportsPage = lazy(() =>
  import('@/modules/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const UsersPage = lazy(() =>
  import('@/modules/users/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const AuditLogsPage = lazy(() =>
  import('@/modules/audit-logs/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);
const ProfilePage = lazy(() =>
  import('@/modules/profile/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

export const AppRouter: React.FC = () => {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<RoleDashboardPage />} />
          <Route
            path="/patients"
            element={
              <ProtectedRoute requiredPermissions="patients:read">
                <PatientsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/appointments"
            element={
              <ProtectedRoute requiredPermissions="appointments:read">
                <AppointmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/medical-records"
            element={
              <ProtectedRoute requiredPermissions={['emr:read', 'nursing_notes:read']}>
                <MedicalRecordsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/laboratory"
            element={
              <ProtectedRoute requiredPermissions={['lab_requests:read', 'lab_tests:read']}>
                <LaboratoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pharmacy"
            element={
              <ProtectedRoute requiredPermissions={['pharmacy:read', 'prescriptions:dispense']}>
                <PharmacyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute requiredPermissions={['invoices:read', 'payments:read']}>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inpatient"
            element={
              <ProtectedRoute requiredPermissions={['admissions:read', 'wards_beds:read']}>
                <InpatientPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctors"
            element={
              <ProtectedRoute requiredPermissions="doctors:read">
                <DoctorsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/departments"
            element={
              <ProtectedRoute requiredPermissions="departments:read">
                <DepartmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff"
            element={
              <ProtectedRoute requiredPermissions={['employees:read', 'attendance:read']}>
                <StaffPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute
                requiredPermissions={[
                  'reports:system_overview',
                  'reports:clinical',
                  'reports:laboratory',
                  'reports:pharmacy',
                  'reports:financial',
                  'reports:staff'
                ]}
              >
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedRoute requiredPermissions="users:read">
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute requiredPermissions="audit_logs:read">
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
};
