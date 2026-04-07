exports.up = function (knex) {
  return knex.schema.createTable('subscription_plans', (table) => {
    table.bigIncrements('id').primary();

    table.string('name').notNullable(); // Basic, Pro, etc
    table.enu('type', ['investor', 'corporate']).notNullable();

    table.decimal('price', 10, 2).notNullable();
    table.integer('duration_days').notNullable();

    table.jsonb('features').nullable(); // limits, benefits

    table.enu('status', ['active', 'inactive']).defaultTo('active');

    table.bigInteger('created_by').references('id').inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['type']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('subscription_plans');
};