import {
  Activity,
  BarChart3,
  BedDouble,
  Building2,
  CalendarDays,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  Pill,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  BriefcaseMedical,
  type LucideIcon
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: string | string[];
  group: 'Overview' | 'Clinical' | 'Operations' | 'Administration';
  enabled: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    group: 'Overview',
    enabled: true
  },
  {
    label: 'Patients',
    path: '/patients',
    icon: Users,
    permission: 'patients:read',
    group: 'Clinical',
    enabled: true
  },
  {
    label: 'Appointments',
    path: '/appointments',
    icon: CalendarDays,
    permission: 'appointments:read',
    group: 'Clinical',
    enabled: true
  },
  {
    label: 'Medical Records',
    path: '/medical-records',
    icon: FileSpreadsheet,
    permission: ['emr:read', 'nursing_notes:read'],
    group: 'Clinical',
    enabled: true
  },
  {
    label: 'Inpatient & Wards',
    path: '/inpatient',
    icon: BedDouble,
    permission: ['admissions:read', 'wards_beds:read'],
    group: 'Clinical',
    enabled: true
  },
  {
    label: 'Laboratory',
    path: '/laboratory',
    icon: FlaskConical,
    permission: ['lab_requests:read', 'lab_tests:read'],
    group: 'Operations',
    enabled: true
  },
  {
    label: 'Pharmacy',
    path: '/pharmacy',
    icon: Pill,
    permission: ['pharmacy:read', 'prescriptions:dispense'],
    group: 'Operations',
    enabled: true
  },
  {
    label: 'Billing & Payments',
    path: '/billing',
    icon: Receipt,
    permission: ['invoices:read', 'payments:read'],
    group: 'Operations',
    enabled: true
  },
  {
    label: 'Doctors',
    path: '/doctors',
    icon: Stethoscope,
    permission: 'doctors:read',
    group: 'Operations',
    enabled: true
  },
  {
    label: 'Departments',
    path: '/departments',
    icon: Building2,
    permission: 'departments:read',
    group: 'Operations',
    enabled: true
  },
  {
    label: 'Staff & Attendance',
    path: '/staff',
    icon: BriefcaseMedical,
    permission: ['employees:read', 'attendance:read'],
    group: 'Administration',
    enabled: true
  },
  {
    label: 'Reports & Analytics',
    path: '/reports',
    icon: BarChart3,
    permission: [
      'reports:system_overview',
      'reports:clinical',
      'reports:laboratory',
      'reports:pharmacy',
      'reports:financial',
      'reports:staff'
    ],
    group: 'Administration',
    enabled: true
  },
  {
    label: 'Users & Roles',
    path: '/users',
    icon: UserCog,
    permission: 'users:read',
    group: 'Administration',
    enabled: true
  },
  {
    label: 'Audit Logs',
    path: '/audit-logs',
    icon: ShieldCheck,
    permission: 'audit_logs:read',
    group: 'Administration',
    enabled: true
  },
  {
    label: 'Profile & Settings',
    path: '/profile',
    icon: Activity,
    group: 'Administration',
    enabled: true
  }
];
