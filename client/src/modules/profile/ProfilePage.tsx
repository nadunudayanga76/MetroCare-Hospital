import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { z } from 'zod';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { ConfirmDialog } from '@/components/common/Modal';
import { PageHeader } from '@/components/data-display/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { authService } from '@/services/auth.service';

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  phone: z.string().trim().optional()
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(10, 'Minimum 10 characters')
      .regex(/[A-Z]/, 'Must include uppercase')
      .regex(/[a-z]/, 'Must include lowercase')
      .regex(/[0-9]/, 'Must include number')
      .regex(/[^A-Za-z0-9]/, 'Must include symbol'),
    confirmPassword: z.string()
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

export const ProfilePage: React.FC = () => {
  const { user, refreshUser, logout, logoutAll } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [logoutAllConfirm, setLogoutAllConfirm] = useState(false);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      phone: user?.phone || ''
    }
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema)
  });

  const onSaveProfile = async (values: ProfileValues) => {
    try {
      await authService.updateProfile(values);
      await refreshUser();
      toast.success('Profile Saved', 'Your personal details have been updated.');
    } catch (err) {
      toast.error('Update Failed', extractApiErrorMessage(err));
    }
  };

  const onChangePassword = async (values: PasswordValues) => {
    try {
      await authService.changePassword(values.currentPassword, values.newPassword);
      toast.success('Password Changed', 'Please sign in again with your new password.');
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error('Password Update Failed', extractApiErrorMessage(err));
    }
  };

  const onConfirmLogoutAll = async () => {
    await logoutAll();
    toast.info('Sessions Revoked', 'You have been signed out from all active devices.');
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Security Settings"
        description="Manage your account details, password strength, and active sessions."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Account Profile"
            description="Your role and permissions are managed centrally by the Hospital Administrator."
            action={user && <Badge variant="clinical">{user.roleName}</Badge>}
          />
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                error={profileForm.formState.errors.firstName?.message}
                {...profileForm.register('firstName')}
              />
              <Input
                label="Last Name"
                required
                error={profileForm.formState.errors.lastName?.message}
                {...profileForm.register('lastName')}
              />
            </div>
            <Input label="Email Address" value={user?.email || ''} disabled />
            <Input label="Username" value={user?.username || ''} disabled />
            <Input
              label="Phone Number"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
            <div className="pt-2">
              <Button
                type="submit"
                leftIcon={<UserCheck className="h-4 w-4" />}
                isLoading={profileForm.formState.isSubmitting}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Change Password"
              description="Changing your password revokes all active refresh tokens immediately."
            />
            <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
              <Input
                label="Current Password"
                type="password"
                required
                error={passwordForm.formState.errors.currentPassword?.message}
                {...passwordForm.register('currentPassword')}
              />
              <Input
                label="New Password"
                type="password"
                required
                helperText="Min 10 characters with uppercase, lowercase, number, and symbol."
                error={passwordForm.formState.errors.newPassword?.message}
                {...passwordForm.register('newPassword')}
              />
              <Input
                label="Confirm New Password"
                type="password"
                required
                error={passwordForm.formState.errors.confirmPassword?.message}
                {...passwordForm.register('confirmPassword')}
              />
              <Button
                type="submit"
                variant="clinical"
                leftIcon={<KeyRound className="h-4 w-4" />}
                isLoading={passwordForm.formState.isSubmitting}
              >
                Update Password
              </Button>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Session Security"
              description="Revoke all active browser sessions across workstations immediately."
            />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm text-slate-600">
                <ShieldCheck className="h-5 w-5 text-clinical-600" />
                <span>Idle timeout protection is active.</span>
              </div>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<LogOut className="h-4 w-4" />}
                onClick={() => setLogoutAllConfirm(true)}
              >
                Sign Out All Devices
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        isOpen={logoutAllConfirm}
        onClose={() => setLogoutAllConfirm(false)}
        onConfirm={() => void onConfirmLogoutAll()}
        title="Sign out from all sessions?"
        message="This will revoke all active access and refresh tokens across every workstation where you are logged in."
        confirmLabel="Revoke All Sessions"
        variant="danger"
      />
    </div>
  );
};
