import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Lock } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Alert } from '@/components/feedback/Feedback';
import { useToast } from '@/contexts/ToastContext';
import { AuthLayout } from '@/layouts/AuthLayout';
import { resetPasswordFormSchema, ResetPasswordFormValues } from '@/schemas/auth.schema';
import { authService } from '@/services/auth.service';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      token: searchParams.get('token') || ''
    }
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setError(null);
    try {
      await authService.resetPassword(values.token, values.newPassword);
      toast.success('Password reset', 'You can now sign in with your new password.');
      navigate('/login');
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Enter your reset token and choose a strong password."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error && <Alert variant="error">{error}</Alert>}

        <Input
          label="Reset Token"
          required
          leftIcon={<KeyRound className="h-4 w-4" />}
          error={errors.token?.message}
          {...register('token')}
        />

        <Input
          label="New Password"
          type="password"
          required
          helperText="At least 10 characters with uppercase, lowercase, number, and symbol."
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />

        <Input
          label="Confirm New Password"
          type="password"
          required
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
          Reset Password
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-navy-900">
          Return to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
};
