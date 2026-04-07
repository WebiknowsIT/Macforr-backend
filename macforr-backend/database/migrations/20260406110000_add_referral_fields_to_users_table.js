exports.up = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.string('referral_code').nullable().unique();
    table
      .bigInteger('referred_by_user_id')
      .nullable()
      .references('id')
      .inTable('users');
    table.timestamp('referred_at').nullable();

    table.index(['referral_code']);
    table.index(['referred_by_user_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.dropIndex(['referred_by_user_id']);
    table.dropIndex(['referral_code']);
    table.dropColumn('referred_at');
    table.dropColumn('referred_by_user_id');
    table.dropColumn('referral_code');
  });
};
