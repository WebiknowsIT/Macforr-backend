exports.up = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.string('phone_isd_code', 8).nullable();
    table.boolean('skip_mobile_otp').notNullable().defaultTo(false);
  });

  await knex.schema.alterTable('investors', (table) => {
    table.integer('signup_step').notNullable().defaultTo(0);
  });
};

exports.down = async function (knex) {
  const hasPhoneIsdCode = await knex.schema.hasColumn('users', 'phone_isd_code');
  const hasSkipMobileOtp = await knex.schema.hasColumn('users', 'skip_mobile_otp');

  if (hasPhoneIsdCode || hasSkipMobileOtp) {
    await knex.schema.alterTable('users', (table) => {
      if (hasPhoneIsdCode) {
        table.dropColumn('phone_isd_code');
      }
      if (hasSkipMobileOtp) {
        table.dropColumn('skip_mobile_otp');
      }
    });
  }

  const hasSignupStep = await knex.schema.hasColumn('investors', 'signup_step');

  if (hasSignupStep) {
    await knex.schema.alterTable('investors', (table) => {
      table.dropColumn('signup_step');
    });
  }
};
