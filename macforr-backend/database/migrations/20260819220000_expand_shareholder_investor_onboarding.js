/**
 * Full shareholder form fields + investor / corporate_investors mapping.
 */
exports.up = async function (knex) {
  const columns = [
    ['category', (table) => table.string('category', 40).nullable()],
    ['mobile', (table) => table.string('mobile', 20).nullable()],
    ['email', (table) => table.string('email', 255).nullable()],
    ['isin', (table) => table.string('isin', 20).nullable()],
    ['instrument_type', (table) => table.string('instrument_type', 40).nullable()],
    ['instrument_class', (table) => table.string('instrument_class', 40).nullable()],
    ['face_value_per_share', (table) => table.decimal('face_value_per_share', 18, 2).nullable()],
    ['total_paid_up_value', (table) => table.decimal('total_paid_up_value', 18, 2).nullable()],
    ['current_value_per_share', (table) => table.decimal('current_value_per_share', 18, 2).nullable()],
    ['total_current_market_value', (table) => table.decimal('total_current_market_value', 18, 2).nullable()],
    ['investor_id', (table) => table.bigInteger('investor_id').nullable().references('id').inTable('investors')],
    [
      'corporate_investor_id',
      (table) =>
        table.bigInteger('corporate_investor_id').nullable().references('id').inTable('corporate_investors'),
    ],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('corporate_shareholders', name))) {
      await knex.schema.alterTable('corporate_shareholders', (table) => addColumn(table));
    }
  }

  await knex.raw(`
    UPDATE corporate_shareholders
    SET category = CASE
      WHEN shareholder_type IN ('entity', 'company') THEN 'company'
      ELSE 'individual'
    END
    WHERE category IS NULL
  `);

  await knex.raw(
    'CREATE INDEX IF NOT EXISTS corporate_shareholders_investor_id_index ON corporate_shareholders (investor_id)'
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS corporate_shareholders_corporate_investor_id_index ON corporate_shareholders (corporate_investor_id)'
  );
};

exports.down = async function (knex) {
  const columns = [
    'corporate_investor_id',
    'investor_id',
    'total_current_market_value',
    'current_value_per_share',
    'total_paid_up_value',
    'face_value_per_share',
    'instrument_class',
    'instrument_type',
    'isin',
    'email',
    'mobile',
    'category',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporate_shareholders', column)) {
      await knex.schema.alterTable('corporate_shareholders', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
