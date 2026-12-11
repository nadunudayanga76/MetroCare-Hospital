import { Request, Response } from 'express';
import * as departmentService from '../services/department.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await departmentService.listDepartments(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Departments retrieved', 200, result.pagination);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  const dept = await departmentService.getDepartmentById(req.params.id);
  sendSuccess(req, res, dept, 'Department details retrieved');
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const created = await departmentService.createDepartment(req.body, req);
  sendSuccess(req, res, created, 'Department created successfully', 201);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const updated = await departmentService.updateDepartment(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Department updated successfully');
});
