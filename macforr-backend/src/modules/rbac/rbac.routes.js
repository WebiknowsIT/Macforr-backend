const express = require('express');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const rbacController = require('./rbac.controller');

const router = express.Router();
const rbacAccess = [authMiddleware, roleMiddleware('superadmin', 'admin')];

router.get('/roles', ...rbacAccess, rbacController.listRoles);
router.post('/roles', ...rbacAccess, rbacController.createRole);
router.put('/roles/:id', ...rbacAccess, rbacController.updateRole);

router.get('/permissions', ...rbacAccess, rbacController.listPermissions);
router.post('/permissions', ...rbacAccess, rbacController.createPermission);

router.get('/roles/:id/permissions', ...rbacAccess, rbacController.getRolePermissions);
router.post('/roles/:id/permissions', ...rbacAccess, rbacController.replaceRolePermissions);

router.get('/users/:id/permissions', ...rbacAccess, rbacController.getUserPermissionOverrides);
router.post('/users/:id/permissions', ...rbacAccess, rbacController.replaceUserPermissionOverrides);

module.exports = router;
