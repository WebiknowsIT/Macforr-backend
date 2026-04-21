exports.seed = async function (knex) {
  const roleNames = ['superadmin', 'admin', 'support_manager', 'corporate', 'investor'];
  const permissionNames = [
    'create_client',
    'edit_client',
    'delete_client',
    'view_clients',
    'manage_roles',
    'manage_permissions',
  ];

  await knex.transaction(async (trx) => {
    await trx('roles')
      .insert(roleNames.map((name) => ({ name, created_at: trx.fn.now(), updated_at: trx.fn.now() })))
      .onConflict('name')
      .ignore();

    await trx('permissions')
      .insert(
        permissionNames.map((name) => ({
          name,
          created_at: trx.fn.now(),
          updated_at: trx.fn.now(),
        }))
      )
      .onConflict('name')
      .ignore();

    const roles = await trx('roles').select('id', 'name').whereIn('name', roleNames);
    const permissions = await trx('permissions').select('id', 'name').whereIn('name', permissionNames);

    const roleIdByName = new Map(roles.map((role) => [role.name, role.id]));
    const permissionIdByName = new Map(permissions.map((permission) => [permission.name, permission.id]));

    const rolePermissionMap = {
      superadmin: permissionNames,
      admin: ['create_client', 'edit_client', 'view_clients'],
      support_manager: ['view_clients', 'edit_client'],
      corporate: ['view_clients'],
      investor: ['view_clients'],
    };

    const rolePermissionsToInsert = [];

    Object.entries(rolePermissionMap).forEach(([roleName, assignedPermissionNames]) => {
      const roleId = roleIdByName.get(roleName);
      if (!roleId) return;

      assignedPermissionNames.forEach((permissionName) => {
        const permissionId = permissionIdByName.get(permissionName);
        if (!permissionId) return;

        rolePermissionsToInsert.push({
          role_id: roleId,
          permission_id: permissionId,
        });
      });
    });

    if (rolePermissionsToInsert.length) {
      await trx('role_permissions')
        .insert(rolePermissionsToInsert)
        .onConflict(['role_id', 'permission_id'])
        .ignore();
    }
  });
};
