import { z } from 'zod';
import { ROLE_CODES } from '../constants/roles';
import { strongPasswordSchema } from './auth.validator';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const createUserSchema = z.object({
  body: z.object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(50)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Username may contain only letters, numbers, dots, underscores, and hyphens'),
    email: z.string().trim().email(),
    password: strongPasswordSchema,
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    phone: z.string().trim().max(30).optional(),
    roleCode: z.enum(Object.values(ROLE_CODES) as [string, ...string[]]),
    departmentId: z.string().regex(objectIdRegex, 'Invalid department ID').optional()
  })
});

export const updateUserSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid user ID')
  }),
  body: z.object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    phone: z.string().trim().max(30).optional(),
    email: z.string().trim().email().optional(),
    roleCode: z.enum(Object.values(ROLE_CODES) as [string, ...string[]]).optional(),
    departmentId: z.string().regex(objectIdRegex, 'Invalid department ID').nullable().optional()
  })
});

export const toggleUserStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid user ID')
  }),
  body: z.object({
    isActive: z.boolean()
  })
});

export const updateRolePermissionsSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid role ID')
  }),
  body: z.object({
    permissionKeys: z.array(z.string().min(3)).min(1, 'At least one permission is required')
  })
});
