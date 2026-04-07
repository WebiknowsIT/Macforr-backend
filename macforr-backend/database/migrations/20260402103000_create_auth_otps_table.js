exports.up = function (knex) {
  return knex.schema.createTable('auth_otps', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');

    table.enu('purpose', ['login']).notNullable().defaultTo('login');
    table.string('channel').notNullable().defaultTo('phone');
    table.string('identifier').notNullable();
    table.string('otp').notNullable();
    table.timestamp('expires_at').notNullable();
    table.timestamp('used_at').nullable();
    table.integer('attempt_count').notNullable().defaultTo(0);
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['identifier']);
    table.index(['expires_at']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('auth_otps');
};
