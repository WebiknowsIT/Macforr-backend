exports.up = function (knex) {
  return knex.schema.createTable('assets', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates');

    table.enu('type', [
      'unlisted_share',
      'gold',
      'silver',
      'fd'
    ]).notNullable();

    table.enu('source', [
      'corporate',   // created by corporate
      'external',    // from third-party API
      'system'       // gold/silver/fd
    ]).notNullable();

    table.string('external_id').unique().nullable();

    table.string('name').notNullable();
    table.decimal('price', 12, 2).defaultTo(0);
    table.decimal('available_qty', 12, 2).defaultTo(0);

    table.jsonb('meta').nullable();

    table.boolean('is_private').defaultTo(false);

    table.enu('status', [
      'active',
      'inactive',
      'blocked'
    ]).defaultTo('active');

    table.bigInteger('created_by')
      .nullable()
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .nullable()
      .references('id')
      .inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    // ⚡ Indexes (IMPORTANT)
    table.index(['type']);
    table.index(['source']);
    table.index(['corporate_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('assets');
};