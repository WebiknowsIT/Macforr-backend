exports.up = async function (knex) {
  await knex.schema.createTable('roles', (table) => {
    table.bigIncrements('id').primary();
    table.string('name').notNullable().unique();
    table.timestamps(true, true);
  });

  await knex.schema.createTable('permissions', (table) => {
    table.bigIncrements('id').primary();
    table.string('name').notNullable().unique();
    table.timestamps(true, true);
  });

  await knex.schema.createTable('role_permissions', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('role_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('roles')
      .onDelete('CASCADE');
    table
      .bigInteger('permission_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('permissions')
      .onDelete('CASCADE');

    table.unique(['role_id', 'permission_id']);
    table.index(['role_id']);
    table.index(['permission_id']);
  });

  await knex.schema.createTable('user_permissions', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table
      .bigInteger('permission_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('permissions')
      .onDelete('CASCADE');
    table.enu('type', ['allow', 'deny']).notNullable();

    table.unique(['user_id', 'permission_id']);
    table.index(['user_id']);
    table.index(['permission_id']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('user_permissions');
  await knex.schema.dropTableIfExists('role_permissions');
  await knex.schema.dropTableIfExists('permissions');
  await knex.schema.dropTableIfExists('roles');
};
