import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, User } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Alert } from '@/components/feedback/Feedback';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { AuthLayout } from '@/layouts/AuthLayout';
import { loginFormSchema, LoginFormValues } from '@/schemas/auth.schema';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema)
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const signedInUser = await login(values.identifier, values.password);
      toast.success('Welcome back', `Signed in as ${signedInUser.firstName} (${signedInUser.roleName})`);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    }
  };

  return (
    <AuthLayout
      title="Sign in to MetroCare HMS"
      subtitle="Sign in with your Patient or Hospital Staff account to manage appointments and care."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Input
          label="Username or Email"
          placeholder="your.username or name@email.com"
          autoComplete="username"
          required
          leftIcon={<User className="h-4 w-4" />}
          error={errors.identifier?.message}
          {...register('identifier')}
        />

        <Input
          label="Password"
          type="password"
          placeholder="••••••••••••"
          autoComplete="current-password"
          required
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-clinical-700 hover:text-clinical-600 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
          Sign In
        </Button>

        <div className="rounded-xl border border-clinical-200/80 bg-clinical-50/50 p-3.5 text-center">
          <p className="text-xs text-slate-600">
            New patient booking an appointment?{' '}
            <Link
              to="/register"
              className="font-semibold text-clinical-700 hover:text-clinical-800 hover:underline"
            >
              Create Patient Account →
            </Link>
          </p>
        </div>

        <div className="border-t border-slate-100 pt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-navy-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to MetroCare HMS Home
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
};
