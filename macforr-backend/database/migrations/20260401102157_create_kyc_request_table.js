exports.up = function (knex) {
  return knex.schema.createTable('kyc_requests', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id')
      .references('id')
      .inTable('users');

    table.enu('user_type', ['investor', 'corporate']).notNullable();

    table.enu('kyc_type', ['basic', 'full']).defaultTo('basic');

    table.enu('status', [
      'draft',
      'submitted',
      'under_review',
      'approved',
      'rejected'
    ]).defaultTo('draft');

    table.bigInteger('verified_by')
      .references('id')
      .inTable('users');

    table.timestamp('verified_at');

    table.text('rejection_reason');

    table.jsonb('meta');

    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['user_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('kyc_requests');
};
