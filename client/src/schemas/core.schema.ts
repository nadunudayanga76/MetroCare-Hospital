import { z } from 'zod';

export const departmentFormSchema = z.object({
  code: z.string().trim().min(2, 'Code min 2 chars').max(20),
  name: z.string().trim().min(2, 'Name is required').max(100),
  location: z.string().trim().optional(),
  contactExtension: z.string().trim().optional(),
  description: z.string().trim().optional()
});
export type DepartmentFormValues = z.infer<typeof departmentFormSchema>;

export const patientFormSchema = z.object({
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  dateOfBirth: z.string().min(4, 'Required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  bloodGroup: z.string().default('Unknown'),
  contactNumber: z.string().trim().min(5, 'Required'),
  email: z.string().trim().email('Valid email').optional().or(z.literal('')),
  street: z.string().trim().optional(),
  city: z.string().trim().optional(),
  emergencyName: z.string().trim().min(1, 'Required'),
  emergencyRelation: z.string().trim().min(1, 'Required'),
  emergencyPhone: z.string().trim().min(5, 'Required'),
  allergies: z.string().optional()
});
export type PatientFormValues = z.infer<typeof patientFormSchema>;

export const doctorFormSchema = z.object({
  userId: z.string().min(1, 'Select a Doctor user account'),
  departmentId: z.string().min(1, 'Select a department'),
  licenseNumber: z.string().trim().min(3, 'License required'),
  specialization: z.string().trim().min(2, 'Specialization required'),
  experienceYears: z.coerce.number().min(0),
  consultationFee: z.coerce.number().min(0)
});
export type DoctorFormValues = z.infer<typeof doctorFormSchema>;
