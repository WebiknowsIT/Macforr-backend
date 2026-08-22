/**
 * Store paid sponsorship rank on reel campaigns.
 * Estimate stays computed-only; Pay & Submit / bid update persist rank.
 */
exports.up = async function (knex) {
  const columns = [
    ['rank', (table) => table.integer('rank').nullable()],
    ['platform_fee', (table) => table.decimal('platform_fee', 12, 2).notNullable().defaultTo(0)],
    ['gst_amount', (table) => table.decimal('gst_amount', 12, 2).notNullable().defaultTo(0)],
    ['payable_amount', (table) => table.decimal('payable_amount', 12, 2).nullable()],
    ['paid_amount', (table) => table.decimal('paid_amount', 12, 2).notNullable().defaultTo(0)],
    ['payment_status', (table) => table.string('payment_status', 20).notNullable().defaultTo('paid')],
    ['paid_at', (table) => table.timestamp('paid_at').nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('reel_campaigns', name))) {
      await knex.schema.alterTable('reel_campaigns', (table) => addColumn(table));
    }
  }

  await knex.raw(
    'CREATE INDEX IF NOT EXISTS reel_campaigns_rank_index ON reel_campaigns (rank)'
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS reel_campaigns_payment_status_index ON reel_campaigns (payment_status)'
  );

  const platformFee = 100;
  const gstRate = 0.18;
  const rows = await knex('reel_campaigns').select('id', 'total_amount', 'daily_budget');

  for (const row of rows) {
    const sponsorship = Number(row.total_amount || 0);
    const gst = Number((Math.round((sponsorship + platformFee) * gstRate * 100) / 100).toFixed(2));
    const payable = Number((sponsorship + platformFee + gst).toFixed(2));
    await knex('reel_campaigns').where({ id: row.id }).update({
      platform_fee: platformFee,
      gst_amount: gst,
      payable_amount: payable,
      paid_amount: payable,
      payment_status: 'paid',
      paid_at: knex.fn.now(),
    });
  }

  const ranked = await knex('reel_campaigns')
    .where({ status: 'active', payment_status: 'paid' })
    .orderBy('daily_budget', 'desc')
    .orderBy('paid_amount', 'desc')
    .orderBy('id', 'asc')
    .select('id');

  for (let index = 0; index < ranked.length; index += 1) {
    await knex('reel_campaigns').where({ id: ranked[index].id }).update({ rank: index + 1 });
  }
};

exports.down = async function (knex) {
  const dropColumns = [
    'rank',
    'platform_fee',
    'gst_amount',
    'payable_amount',
    'paid_amount',
    'payment_status',
    'paid_at',
  ];

  for (const name of dropColumns) {
    if (await knex.schema.hasColumn('reel_campaigns', name)) {
      await knex.schema.alterTable('reel_campaigns', (table) => {
        table.dropColumn(name);
      });
    }
  }
};
