exports.up = function (knex) {
  return knex.schema.createTable('blacklisted_tokens', (table) => {
    table.bigIncrements('id').primary();
    table.bigInteger('user_id')
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.text('token').notNullable();
    table.timestamp('expires_at').nullable();
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['expires_at']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('blacklisted_tokens');
};
