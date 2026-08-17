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

exports.down = async function (knex) {
  const hasReferredAt = await knex.schema.hasColumn('users', 'referred_at');
  const hasReferredByUserId = await knex.schema.hasColumn('users', 'referred_by_user_id');
  const hasReferralCode = await knex.schema.hasColumn('users', 'referral_code');

  if (hasReferredAt || hasReferredByUserId || hasReferralCode) {
    await knex.schema.alterTable('users', (table) => {
      if (hasReferredByUserId) {
        table.dropIndex(['referred_by_user_id']);
      }
      if (hasReferralCode) {
        table.dropIndex(['referral_code']);
      }
      if (hasReferredAt) {
        table.dropColumn('referred_at');
      }
      if (hasReferredByUserId) {
        table.dropColumn('referred_by_user_id');
      }
      if (hasReferralCode) {
        table.dropColumn('referral_code');
      }
    });
  }
};
