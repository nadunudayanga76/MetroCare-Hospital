import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId');

export const createEmployeeSchema = z.object({
  body: z.object({
    userId: objectId.optional(),
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    email: z.string().trim().email(),
    phone: z.string().trim().min(5),
    departmentId: objectId,
    jobTitle: z.string().trim().min(2),
    employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'On-Call']).optional(),
    hireDate: z.string().min(4)
  })
});

export const recordAttendanceSchema = z.object({
  body: z.object({
    employeeId: objectId,
    date: z.string().min(8),
    status: z.enum(['Present', 'Absent', 'Late', 'Half Day', 'On Leave']),
    notes: z.string().optional()
  })
});

export const requestLeaveSchema = z.object({
  body: z.object({
    employeeId: objectId.optional(),
    leaveType: z.enum(['Annual', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Unpaid']),
    startDate: z.string().min(8),
    endDate: z.string().min(8),
    reason: z.string().trim().min(3)
  })
});

export const reviewLeaveSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(['Approved', 'Rejected']),
    reviewComment: z.string().optional()
  })
});
