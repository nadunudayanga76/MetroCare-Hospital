import { z } from 'zod';

export const strongPasswordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().trim().min(3, 'Username or email is required'),
    password: z.string().min(1, 'Password is required')
  })
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema
  })
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email address is required')
  })
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().trim().min(20, 'Valid reset token is required'),
    newPassword: strongPasswordSchema
  })
});

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    phone: z.string().trim().max(30).optional()
  })
});

export const registerPatientSchema = z.object({
  body: z.object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(50, 'Username must be at most 50 characters')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, or hyphens'),
    email: z.string().trim().email('Valid email address is required'),
    password: strongPasswordSchema,
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    dateOfBirth: z.string().min(4, 'Date of birth is required'),
    gender: z.enum(['Male', 'Female', 'Other']),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
      .optional()
      .default('Unknown'),
    contactNumber: z.string().trim().min(7, 'Contact number is required').max(30),
    address: z
      .object({
        street: z.string().trim().max(160).optional(),
        city: z.string().trim().max(80).optional(),
        state: z.string().trim().max(80).optional(),
        postalCode: z.string().trim().max(30).optional(),
        country: z.string().trim().max(80).optional()
      })
      .optional(),
    emergencyContact: z.object({
      name: z.string().trim().min(1, 'Emergency contact name is required').max(120),
      relationship: z.string().trim().min(1, 'Relationship is required').max(60),
      phone: z.string().trim().min(7, 'Emergency contact phone is required').max(30)
    })
  })
});
