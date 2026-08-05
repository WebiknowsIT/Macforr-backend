exports.up = async function (knex) {
  const hasCompanyEmail = await knex.schema.hasColumn('corporates', 'company_email');
  const hasCompanyPhone = await knex.schema.hasColumn('corporates', 'company_phone');

  if (hasCompanyEmail || hasCompanyPhone) {
    await knex.schema.alterTable('corporates', (table) => {
      if (hasCompanyEmail) {
        table.dropColumn('company_email');
      }
      if (hasCompanyPhone) {
        table.dropColumn('company_phone');
      }
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.string('company_email', 255).nullable();
    table.string('company_phone', 50).nullable();
  });
};
