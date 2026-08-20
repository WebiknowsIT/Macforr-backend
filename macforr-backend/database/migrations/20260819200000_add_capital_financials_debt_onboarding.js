/**
 * Business Overview & Capital, Financial Information, Debt Structure.
 */
exports.up = async function (knex) {
  const capitalColumns = [
    ['authorized_share_amount', (table) => table.decimal('authorized_share_amount', 18, 2).nullable()],
    ['authorized_share_count', (table) => table.decimal('authorized_share_count', 18, 2).nullable()],
    ['authorized_face_value', (table) => table.decimal('authorized_face_value', 18, 2).nullable()],
    ['authorized_currency', (table) => table.string('authorized_currency', 8).nullable()],
    ['authorized_document_url', (table) => table.string('authorized_document_url', 500).nullable()],
    ['paid_up_share_amount', (table) => table.decimal('paid_up_share_amount', 18, 2).nullable()],
    ['paid_up_share_count', (table) => table.decimal('paid_up_share_count', 18, 2).nullable()],
    ['paid_up_currency', (table) => table.string('paid_up_currency', 8).nullable()],
    ['paid_up_document_url', (table) => table.string('paid_up_document_url', 500).nullable()],
  ];

  for (const [name, addColumn] of capitalColumns) {
    if (!(await knex.schema.hasColumn('corporates', name))) {
      await knex.schema.alterTable('corporates', (table) => addColumn(table));
    }
  }

  if (!(await knex.schema.hasTable('corporate_shareholders'))) {
    await knex.schema.createTable('corporate_shareholders', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table.string('full_name', 255).notNullable();
      table.string('shareholder_type', 40).notNullable().defaultTo('individual');
      table.string('pan', 20).nullable();
      table.decimal('shares_held', 18, 2).notNullable().defaultTo(0);
      table.decimal('percentage', 8, 4).nullable();
      table.jsonb('meta').nullable();
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['corporate_id']);
    });
  }

  if (!(await knex.schema.hasTable('corporate_financials'))) {
    await knex.schema.createTable('corporate_financials', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table.string('financial_year', 20).notNullable();
      table.decimal('revenue', 18, 2).nullable();
      table.decimal('pat', 18, 2).nullable();
      table.decimal('ebitda', 18, 2).nullable();
      table.string('document_url', 500).nullable();
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['corporate_id']);
    });
  }

  if (!(await knex.schema.hasTable('corporate_debts'))) {
    await knex.schema.createTable('corporate_debts', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table.string('lender_name', 255).notNullable();
      table.string('facility_type', 40).nullable();
      table.decimal('sanctioned_amount', 18, 2).nullable();
      table.decimal('outstanding_amount', 18, 2).nullable();
      table.string('currency', 8).nullable().defaultTo('INR');
      table.string('document_url', 500).nullable();
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['corporate_id']);
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_debts');
  await knex.schema.dropTableIfExists('corporate_financials');
  await knex.schema.dropTableIfExists('corporate_shareholders');

  const columns = [
    'paid_up_document_url',
    'paid_up_currency',
    'paid_up_share_count',
    'paid_up_share_amount',
    'authorized_document_url',
    'authorized_currency',
    'authorized_face_value',
    'authorized_share_count',
    'authorized_share_amount',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      await knex.schema.alterTable('corporates', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
