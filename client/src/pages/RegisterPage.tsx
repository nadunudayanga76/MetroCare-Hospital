import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, Lock, Mail, Phone, ShieldCheck, User, UserPlus } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/Input';
import { Alert } from '@/components/feedback/Feedback';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { registerPatientFormSchema, RegisterPatientFormValues } from '@/schemas/auth.schema';

export const RegisterPage: React.FC = () => {
  const { registerPatient } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterPatientFormValues>({
    resolver: zodResolver(registerPatientFormSchema),
    defaultValues: {
      gender: 'Male',
      bloodGroup: 'Unknown',
      emergencyContactRelationship: 'Family'
    }
  });

  const onSubmit = async (values: RegisterPatientFormValues) => {
    setServerError(null);
    try {
      const createdUser = await registerPatient({
        username: values.username,
        email: values.email,
        password: values.password,
        firstName: values.firstName,
        lastName: values.lastName,
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        bloodGroup: values.bloodGroup,
        contactNumber: values.contactNumber,
        address: values.city ? { city: values.city } : undefined,
        emergencyContact: {
          name: values.emergencyContactName,
          relationship: values.emergencyContactRelationship,
          phone: values.emergencyContactPhone
        }
      });

      toast.success(
        'Patient Account Created',
        `Welcome ${createdUser.firstName}! Your Patient ID is ${createdUser.patientCode || 'ready'}.`
      );
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Unable to create account. Please review your details.'));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Activity className="h-5 w-5 text-clinical-200" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold leading-none text-navy-900">
                MetroCare <span className="text-clinical-600">HMS</span>
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Patient Registration Portal
              </p>
            </div>
          </Link>

          <Link
            to="/login"
            className="text-xs font-semibold text-clinical-700 hover:text-clinical-800 hover:underline"
          >
            Already have an account? Login →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-modal sm:p-8">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-semibold text-clinical-700">
              <UserPlus className="h-3.5 w-3.5" />
              Patient Self-Registration
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-navy-900">
              Create Your Patient Account
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Choose your username and password to book doctor appointments, track visits, and view
              your verified lab reports, prescriptions, and bills online.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
            {serverError && <Alert variant="error">{serverError}</Alert>}

            {/* Section 1: Login Credentials */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                1. Account Login Credentials
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Input
                  label="Username"
                  placeholder="e.g., kavindu.perera"
                  autoComplete="username"
                  required
                  leftIcon={<User className="h-4 w-4" />}
                  error={errors.username?.message}
                  {...register('username')}
                />
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  leftIcon={<Mail className="h-4 w-4" />}
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Input
                  label="Password"
                  type="password"
                  placeholder="Min 10 chars, A-z, 0-9, symbol"
                  autoComplete="new-password"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  error={errors.password?.message}
                  {...register('password')}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Password must be at least 10 characters and include uppercase, lowercase, a number, and
                a special character (e.g., <span className="font-mono">Patient@2026!</span>).
              </p>
            </div>

            {/* Section 2: Patient Profile */}
            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                2. Personal Details
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Input
                  label="First Name"
                  placeholder="First name"
                  required
                  error={errors.firstName?.message}
                  {...register('firstName')}
                />
                <Input
                  label="Last Name"
                  placeholder="Last name"
                  required
                  error={errors.lastName?.message}
                  {...register('lastName')}
                />
                <Input
                  label="Date of Birth"
                  type="date"
                  required
                  error={errors.dateOfBirth?.message}
                  {...register('dateOfBirth')}
                />
                <Select
                  label="Gender"
                  required
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                    { value: 'Other', label: 'Other' }
                  ]}
                  error={errors.gender?.message}
                  {...register('gender')}
                />
                <Input
                  label="Phone Number"
                  placeholder="+94 77 123 4567"
                  required
                  leftIcon={<Phone className="h-4 w-4" />}
                  error={errors.contactNumber?.message}
                  {...register('contactNumber')}
                />
                <Select
                  label="Blood Group"
                  options={[
                    { value: 'Unknown', label: 'Unknown' },
                    { value: 'A+', label: 'A+' },
                    { value: 'A-', label: 'A-' },
                    { value: 'B+', label: 'B+' },
                    { value: 'B-', label: 'B-' },
                    { value: 'AB+', label: 'AB+' },
                    { value: 'AB-', label: 'AB-' },
                    { value: 'O+', label: 'O+' },
                    { value: 'O-', label: 'O-' }
                  ]}
                  error={errors.bloodGroup?.message}
                  {...register('bloodGroup')}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="City / Location"
                    placeholder="e.g., Colombo"
                    error={errors.city?.message}
                    {...register('city')}
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Emergency Contact */}
            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                3. Emergency Contact
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <Input
                  label="Contact Name"
                  placeholder="Full name"
                  required
                  error={errors.emergencyContactName?.message}
                  {...register('emergencyContactName')}
                />
                <Input
                  label="Relationship"
                  placeholder="Spouse / Parent / Sibling"
                  required
                  error={errors.emergencyContactRelationship?.message}
                  {...register('emergencyContactRelationship')}
                />
                <Input
                  label="Emergency Phone"
                  placeholder="+94 77 987 6543"
                  required
                  error={errors.emergencyContactPhone?.message}
                  {...register('emergencyContactPhone')}
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-clinical-600 mt-0.5" />
              <span>
                Your account is automatically assigned a unique Hospital Patient ID (
                <span className="font-mono font-semibold">PAT-*</span>) and secured with strict
                patient-only access controls.
              </span>
            </div>

            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
              Create Patient Account &amp; Continue
            </Button>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-navy-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
              <Link to="/login" className="font-semibold text-clinical-700 hover:underline">
                Sign in instead →
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
