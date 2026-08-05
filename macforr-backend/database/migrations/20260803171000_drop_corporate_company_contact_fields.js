exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.dropColumn('company_email');
    table.dropColumn('company_phone');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.string('company_email', 255).nullable();
    table.string('company_phone', 50).nullable();
  });
};
