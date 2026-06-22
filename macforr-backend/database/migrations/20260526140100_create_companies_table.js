exports.up = function (knex) {
  return knex.schema.createTable('companies', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('sector_id')
      .notNullable()
      .references('id')
      .inTable('sectors');
    table.string('name', 255).notNullable();
    table.string('legal_name', 255).nullable();
    table.string('symbol', 50).nullable();
    table.string('logo_url', 500).nullable();
    table.text('about').nullable();
    table.jsonb('strengths').nullable();
    table.jsonb('weaknesses').nullable();
    table
      .bigInteger('corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates');
    table.enu('source', ['system', 'external', 'corporate']).defaultTo('system');
    table.enu('status', ['active', 'inactive']).defaultTo('active');
    table.integer('display_order').defaultTo(0);
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['sector_id']);
    table.index(['corporate_id']);
    table.index(['status']);
    table.index(['display_order']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('companies');
};
