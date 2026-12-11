import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { z } from 'zod';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Alert } from '@/components/feedback/Feedback';
import { AuthLayout } from '@/layouts/AuthLayout';
import { authService } from '@/services/auth.service';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address')
});

type ForgotValues = z.infer<typeof forgotSchema>;

export const ForgotPasswordPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema)
  });

  const onSubmit = async (values: ForgotValues) => {
    setError(null);
    try {
      await authService.forgotPassword(values.email);
      setSubmitted(true);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered hospital email to receive password reset instructions."
    >
      {submitted ? (
        <div className="space-y-4">
          <Alert variant="success" title="Reset Instructions Sent">
            If an active account matches that email, a time-limited password reset token has been
            issued.
          </Alert>
          <Link
            to="/reset-password"
            className="block text-center text-sm font-medium text-clinical-700 hover:underline"
          >
            Have a reset token? Continue to reset password →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <Alert variant="error">{error}</Alert>}
          <Input
            label="Work Email"
            type="email"
            required
            placeholder="name@metrocare.hms"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
            Request Password Reset
          </Button>
        </form>
      )}

      <div className="mt-6 border-t border-slate-100 pt-4 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
};
