const AppError = require('../../shared/errors/AppError');
const asyncHandler = require('../../shared/utils/asyncHandler');
const rbacService = require('./services/rbac.service');

function parseId(value, label) {
  const id = Number(value);
  if (!id) {
    throw new AppError(`Valid ${label} is required`, 400);
  }
  return id;
}

const listRoles = asyncHandler(async (req, res) => {
  const data = await rbacService.listRoles();
  res.json({ success: true, message: 'Roles fetched successfully', data });
});

const createRole = asyncHandler(async (req, res) => {
  const data = await rbacService.createRole(req.body || {});
  res.status(201).json({ success: true, message: 'Role created successfully', data });
});

const updateRole = asyncHandler(async (req, res) => {
  const data = await rbacService.updateRole(parseId(req.params.id, 'role id'), req.body || {});
  res.json({ success: true, message: 'Role updated successfully', data });
});

const listPermissions = asyncHandler(async (req, res) => {
  const data = await rbacService.listPermissions();
  res.json({ success: true, message: 'Permissions fetched successfully', data });
});

const createPermission = asyncHandler(async (req, res) => {
  const data = await rbacService.createPermission(req.body || {});
  res.status(201).json({ success: true, message: 'Permission created successfully', data });
});

const getRolePermissions = asyncHandler(async (req, res) => {
  const data = await rbacService.getRolePermissions(parseId(req.params.id, 'role id'));
  res.json({ success: true, message: 'Role permissions fetched successfully', data });
});

const replaceRolePermissions = asyncHandler(async (req, res) => {
  const data = await rbacService.replaceRolePermissions(parseId(req.params.id, 'role id'), req.body || {});
  res.json({ success: true, message: 'Role permissions updated successfully', data });
});

const getUserPermissionOverrides = asyncHandler(async (req, res) => {
  const data = await rbacService.getUserPermissionOverrides(parseId(req.params.id, 'user id'));
  res.json({ success: true, message: 'User permission overrides fetched successfully', data });
});

const replaceUserPermissionOverrides = asyncHandler(async (req, res) => {
  const data = await rbacService.replaceUserPermissionOverrides(
    parseId(req.params.id, 'user id'),
    req.body
  );
  res.json({ success: true, message: 'User permission overrides updated successfully', data });
});

module.exports = {
  listRoles,
  createRole,
  updateRole,
  listPermissions,
  createPermission,
  getRolePermissions,
  replaceRolePermissions,
  getUserPermissionOverrides,
  replaceUserPermissionOverrides,
};
