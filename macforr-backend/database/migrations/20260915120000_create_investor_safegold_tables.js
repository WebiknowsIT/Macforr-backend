/**
 * SafeGold investor mapping + gold transaction log.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('investor_safegold_users', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.bigInteger('safegold_user_id').notNullable();
    table.string('name', 150).nullable();
    table.string('mobile_no', 20).nullable();
    table.string('email', 150).nullable();
    table.string('pin_code', 10).nullable();
    table.string('delivery_address', 500).nullable();
    table.jsonb('raw_response').nullable();
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.unique(['user_id'], { indexName: 'investor_safegold_users_user_unique' });
    table.unique(['safegold_user_id'], {
      indexName: 'investor_safegold_users_sg_user_unique',
    });
    table.index(['user_id']);
  });

  await knex.schema.createTable('investor_gold_transactions', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.bigInteger('safegold_user_id').notNullable();
    table.enu('type', ['buy', 'sell']).notNullable();
    table.bigInteger('safegold_tx_id').nullable();
    table.string('rate_id', 64).nullable();
    table.decimal('gold_amount', 18, 4).nullable();
    table.decimal('price', 18, 2).nullable();
    table.string('status', 64).notNullable().defaultTo('pending');
    table.jsonb('verify_response').nullable();
    table.jsonb('confirm_response').nullable();
    table.jsonb('status_response').nullable();
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['user_id']);
    table.index(['safegold_tx_id']);
    table.index(['type']);
    table.index(['status']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('investor_gold_transactions');
  await knex.schema.dropTableIfExists('investor_safegold_users');
};
