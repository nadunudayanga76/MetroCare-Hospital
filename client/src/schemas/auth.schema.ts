import { z } from 'zod';

export const strongPasswordSchema = z
  .string()
  .min(10, 'Minimum 10 characters')
  .regex(/[A-Z]/, 'Must include an uppercase letter')
  .regex(/[a-z]/, 'Must include a lowercase letter')
  .regex(/[0-9]/, 'Must include a number')
  .regex(/[^A-Za-z0-9]/, 'Must include a special character');

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your username or email'),
  password: z.string().min(1, 'Password is required')
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const forgotPasswordFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address')
});
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    token: z.string().trim().min(20, 'Enter the full reset token'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

export const profileFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  phone: z.string().trim().optional()
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });
export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;

export const registerPatientFormSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(50, 'Username is too long')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, numbers, dots, underscores, or hyphens'),
    email: z.string().trim().email('Enter a valid email address'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    dateOfBirth: z.string().min(4, 'Date of birth is required'),
    gender: z.enum(['Male', 'Female', 'Other']),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
      .default('Unknown'),
    contactNumber: z.string().trim().min(7, 'Enter a valid phone number'),
    city: z.string().trim().optional(),
    emergencyContactName: z.string().trim().min(1, 'Emergency contact name is required'),
    emergencyContactRelationship: z.string().trim().min(1, 'Relationship is required'),
    emergencyContactPhone: z.string().trim().min(7, 'Emergency contact phone is required')
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match'
  });
export type RegisterPatientFormValues = z.infer<typeof registerPatientFormSchema>;
