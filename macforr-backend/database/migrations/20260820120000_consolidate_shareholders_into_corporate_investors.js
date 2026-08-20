/**
 * Store cap-table shareholders in corporate_investors only.
 * Migrates existing corporate_shareholders rows, then drops that table.
 */
exports.up = async function (knex) {
  const columns = [
    ['pan', (table) => table.string('pan', 20).nullable()],
    ['category', (table) => table.string('category', 40).nullable()],
    ['isin', (table) => table.string('isin', 20).nullable()],
    ['instrument_type', (table) => table.string('instrument_type', 40).nullable()],
    ['instrument_class', (table) => table.string('instrument_class', 40).nullable()],
    ['face_value_per_share', (table) => table.decimal('face_value_per_share', 18, 2).nullable()],
    ['total_paid_up_value', (table) => table.decimal('total_paid_up_value', 18, 2).nullable()],
    ['current_value_per_share', (table) => table.decimal('current_value_per_share', 18, 2).nullable()],
    ['total_current_market_value', (table) => table.decimal('total_current_market_value', 18, 2).nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('corporate_investors', name))) {
      await knex.schema.alterTable('corporate_investors', (table) => addColumn(table));
    }
  }

  await knex.raw(
    'CREATE INDEX IF NOT EXISTS corporate_investors_corporate_pan_index ON corporate_investors (corporate_id, pan)'
  );

  if (!(await knex.schema.hasTable('corporate_shareholders'))) {
    return;
  }

  const shareholders = await knex('corporate_shareholders').whereNull('deleted_at');

  for (const row of shareholders) {
    const payload = {
      full_name: row.full_name,
      email: row.email || null,
      phone: row.mobile || row.phone || null,
      shares_held: row.shares_held,
      investment_amount: row.total_paid_up_value ?? row.investment_amount ?? null,
      pan: row.pan || null,
      category: row.category || row.shareholder_type || null,
      isin: row.isin || null,
      instrument_type: row.instrument_type || null,
      instrument_class: row.instrument_class || null,
      face_value_per_share: row.face_value_per_share || null,
      total_paid_up_value: row.total_paid_up_value || null,
      current_value_per_share: row.current_value_per_share || null,
      total_current_market_value: row.total_current_market_value || null,
      updated_at: knex.fn.now(),
    };

    if (row.corporate_investor_id) {
      const mapping = await knex('corporate_investors').where({ id: row.corporate_investor_id }).first();
      if (mapping) {
        const existingMeta =
          mapping.meta && typeof mapping.meta === 'object' ? mapping.meta : {};
        await knex('corporate_investors')
          .where({ id: mapping.id })
          .update({
            ...payload,
            investor_id: mapping.investor_id || row.investor_id || null,
            status: mapping.status || 'active',
            meta: {
              ...existingMeta,
              origin: existingMeta.origin || 'onboarding_shareholder',
              migratedFromShareholderId: row.id,
            },
          });
        continue;
      }
    }

    await knex('corporate_investors').insert({
      corporate_id: row.corporate_id,
      investor_id: row.investor_id || null,
      source: 'manual',
      status: 'active',
      meta: {
        origin: 'onboarding_shareholder',
        migratedFromShareholderId: row.id,
      },
      created_at: row.created_at || knex.fn.now(),
      ...payload,
    });
  }

  await knex.schema.dropTableIfExists('corporate_shareholders');
};

exports.down = async function (knex) {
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
      table.string('category', 40).nullable();
      table.string('mobile', 20).nullable();
      table.string('email', 255).nullable();
      table.string('isin', 20).nullable();
      table.string('instrument_type', 40).nullable();
      table.string('instrument_class', 40).nullable();
      table.decimal('face_value_per_share', 18, 2).nullable();
      table.decimal('total_paid_up_value', 18, 2).nullable();
      table.decimal('current_value_per_share', 18, 2).nullable();
      table.decimal('total_current_market_value', 18, 2).nullable();
      table.bigInteger('investor_id').nullable().references('id').inTable('investors');
      table.bigInteger('corporate_investor_id').nullable().references('id').inTable('corporate_investors');
      table.jsonb('meta').nullable();
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['corporate_id']);
    });
  }

  const columns = [
    'total_current_market_value',
    'current_value_per_share',
    'total_paid_up_value',
    'face_value_per_share',
    'instrument_class',
    'instrument_type',
    'isin',
    'category',
    'pan',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporate_investors', column)) {
      await knex.schema.alterTable('corporate_investors', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
