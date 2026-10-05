exports.up = async function (knex) {
  const hasColumn = await knex.schema.hasColumn('corporates', 'contact_phone_isd');
  if (!hasColumn) {
    await knex.schema.alterTable('corporates', (table) => {
      table.string('contact_phone_isd', 8).nullable();
    });
  }
};

exports.down = async function (knex) {
  const hasColumn = await knex.schema.hasColumn('corporates', 'contact_phone_isd');
  if (hasColumn) {
    await knex.schema.alterTable('corporates', (table) => {
      table.dropColumn('contact_phone_isd');
    });
  }
};
