exports.up = async function (knex) {
  await knex.schema.createTable('corporate_investors', (table) => {
    table.bigIncrements('id').primary();

    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');

    table
      .bigInteger('investor_id')
      .nullable()
      .references('id')
      .inTable('investors');

    table.string('full_name').notNullable();
    table.string('email').nullable();
    table.string('phone').nullable();
    table.decimal('shares_held', 12, 2).nullable();
    table.decimal('investment_amount', 14, 2).nullable();

    table
      .enu('source', ['manual', 'import', 'platform'])
      .notNullable()
      .defaultTo('manual');

    table
      .enu('status', ['active', 'inactive', 'pending'])
      .notNullable()
      .defaultTo('active');

    table.jsonb('meta').nullable();

    table
      .bigInteger('created_by')
      .nullable()
      .references('id')
      .inTable('users');

    table
      .bigInteger('updated_by')
      .nullable()
      .references('id')
      .inTable('users');

    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['corporate_id']);
    table.index(['investor_id']);
    table.index(['email']);
    table.index(['status']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_investors');
};
