exports.up = function (knex) {
  return knex.schema.createTable('sectors', (table) => {
    table.bigIncrements('id').primary();
    table.string('name', 120).notNullable();
    table.string('slug', 140).notNullable().unique();
    table.text('description').nullable();
    table.string('icon_url', 500).nullable();
    table.integer('display_order').defaultTo(0);
    table.enu('status', ['active', 'inactive']).defaultTo('active');
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['status']);
    table.index(['display_order']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('sectors');
};
