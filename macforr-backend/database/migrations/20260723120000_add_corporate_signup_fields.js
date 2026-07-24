exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.integer('signup_step').notNullable().defaultTo(0);
    table.boolean('is_phone_verified').notNullable().defaultTo(false);
    table.boolean('is_email_verified').notNullable().defaultTo(false);
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.dropColumn('is_email_verified');
    table.dropColumn('is_phone_verified');
    table.dropColumn('signup_step');
  });
};
