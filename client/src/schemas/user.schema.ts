import { z } from 'zod';
import { strongPasswordSchema } from './auth.schema';

export const createUserFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  username: z
    .string()
    .trim()
    .min(3, 'Minimum 3 characters')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Letters, numbers, dots, underscores, hyphens only'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().optional(),
  roleCode: z.string().min(1, 'Select a role'),
  password: strongPasswordSchema
});
export type CreateUserFormValues = z.infer<typeof createUserFormSchema>;

export const editUserFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().optional(),
  roleCode: z.string().min(1, 'Select a role')
});
export type EditUserFormValues = z.infer<typeof editUserFormSchema>;
