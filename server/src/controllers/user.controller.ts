import { Request, Response } from 'express';
import * as userService from '../services/user.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await userService.listUsers(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Users retrieved successfully', 200, result.pagination);
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getUserById(req.params.id);
  sendSuccess(req, res, user, 'User details retrieved');
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const created = await userService.createUser(req.body, req);
  sendSuccess(req, res, created, 'User account created successfully', 201);
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const updated = await userService.updateUser(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'User account updated successfully');
});

export const toggleStatus = asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = req.body as { isActive: boolean };
  const updated = await userService.toggleUserStatus(req.params.id, isActive, req);
  sendSuccess(
    req,
    res,
    updated,
    isActive ? 'User account activated' : 'User account deactivated'
  );
});

export const getRoles = asyncHandler(async (req: Request, res: Response) => {
  const data = await userService.listRolesWithPermissions();
  sendSuccess(req, res, data, 'Roles and permissions retrieved');
});

export const updateRolePermissions = asyncHandler(async (req: Request, res: Response) => {
  const { permissionKeys } = req.body as { permissionKeys: string[] };
  const updated = await userService.updateRolePermissions(req.params.id, permissionKeys, req);
  sendSuccess(req, res, updated, 'Role permissions updated successfully');
});
