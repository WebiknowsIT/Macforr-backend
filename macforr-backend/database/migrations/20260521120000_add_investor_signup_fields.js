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
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('phone_isd_code');
    table.dropColumn('skip_mobile_otp');
  });

  await knex.schema.alterTable('investors', (table) => {
    table.dropColumn('signup_step');
  });
};
