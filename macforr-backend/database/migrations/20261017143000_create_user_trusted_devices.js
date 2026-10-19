exports.up = async function (knex) {
  if (!(await knex.schema.hasTable('user_trusted_devices'))) {
    await knex.schema.createTable('user_trusted_devices', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('user_id')
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE');
      table.string('device_id', 128).notNullable();
      table.string('device_name', 255).nullable();
      table.string('platform', 32).nullable();
      table.string('ip_address').nullable();
      table.string('user_agent').nullable();
      table.timestamp('trusted_at').nullable();
      table.timestamp('last_login_at').nullable();
      table.timestamp('revoked_at').nullable();
      table.timestamps(true, true);

      table.unique(['user_id', 'device_id'], {
        indexName: 'user_trusted_devices_user_device_unique',
      });
      table.index(['user_id']);
    });
  }

  if (!(await knex.schema.hasColumn('auth_refresh_tokens', 'device_id'))) {
    await knex.schema.alterTable('auth_refresh_tokens', (table) => {
      table.string('device_id', 128).nullable();
      table.index(['device_id'], 'auth_refresh_tokens_device_id_idx');
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('auth_refresh_tokens', 'device_id')) {
    await knex.schema.alterTable('auth_refresh_tokens', (table) => {
      table.dropIndex(['device_id'], 'auth_refresh_tokens_device_id_idx');
      table.dropColumn('device_id');
    });
  }

  await knex.schema.dropTableIfExists('user_trusted_devices');
};
