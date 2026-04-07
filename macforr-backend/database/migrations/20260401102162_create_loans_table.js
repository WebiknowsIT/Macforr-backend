exports.up = function (knex) {
  return knex.schema.createTable('loans', (table) => {
    table.bigIncrements('id').primary();

    table.decimal('principal_amount', 14, 2).notNullable();
    table.decimal('interest_rate', 5, 2).notNullable(); // annual %
    table.integer('tenure_months').notNullable();

    table.decimal('emi_amount', 12, 2).nullable();
    table.decimal('total_interest', 14, 2).nullable();
    table.decimal('total_payable', 14, 2).nullable();

    table.date('start_date').nullable();
    table.date('end_date').nullable();

    table.enu('status', [
      'active',
      'inactive',
      'closed'
    ]).defaultTo('closed');

    // 📄 Additional info
    table.text('remarks').nullable();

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

    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('loans');
};
