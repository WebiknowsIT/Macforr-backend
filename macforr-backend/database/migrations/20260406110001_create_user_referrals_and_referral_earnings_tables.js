exports.up = async function (knex) {
  await knex.schema.createTable('user_referrals', (table) => {
    table.bigIncrements('id').primary();

    table
      .bigInteger('referrer_user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table
      .bigInteger('referred_user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table.string('referral_code').notNullable();
    table.decimal('reward_percentage', 5, 2).notNullable().defaultTo(2.5);
    table.timestamp('starts_at').nullable();
    table.timestamp('ends_at').nullable();
    table.timestamp('first_transaction_at').nullable();

    table
      .enu('status', ['pending', 'active', 'expired', 'cancelled', 'completed'])
      .notNullable()
      .defaultTo('active');

    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.unique(['referred_user_id']);
    table.index(['referrer_user_id']);
    table.index(['referred_user_id']);
    table.index(['status']);
  });

  await knex.schema.createTable('referral_earnings', (table) => {
    table.bigIncrements('id').primary();

    table
      .bigInteger('referral_id')
      .notNullable()
      .references('id')
      .inTable('user_referrals')
      .onDelete('CASCADE');

    table
      .bigInteger('referrer_user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table
      .bigInteger('referred_user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table
      .bigInteger('transaction_id')
      .notNullable()
      .references('id')
      .inTable('transactions')
      .onDelete('CASCADE');

    table.decimal('transaction_amount', 14, 2).notNullable();
    table.decimal('reward_percentage', 5, 2).notNullable();
    table.decimal('reward_amount', 14, 2).notNullable();

    table
      .enu('status', ['pending', 'approved', 'paid', 'rejected'])
      .notNullable()
      .defaultTo('pending');

    table.timestamp('eligible_at').nullable();
    table.timestamp('paid_at').nullable();
    table.text('remarks').nullable();

    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.unique(['transaction_id']);
    table.index(['referral_id']);
    table.index(['referrer_user_id']);
    table.index(['referred_user_id']);
    table.index(['status']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('referral_earnings');
  await knex.schema.dropTableIfExists('user_referrals');
};
