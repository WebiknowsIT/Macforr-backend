exports.up = function (knex) {
  return knex.schema.createTable('auth_refresh_tokens', (table) => {
    table.bigIncrements('id').primary();
    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('token_hash').notNullable();
    table.timestamp('expires_at').notNullable();
    table.timestamp('revoked_at').nullable();
    table.string('device_name').nullable();
    table.string('ip_address').nullable();
    table.string('user_agent').nullable();
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['expires_at']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('auth_refresh_tokens');
};
