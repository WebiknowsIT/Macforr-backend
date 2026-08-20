exports.up = async function (knex) {
  const hasLogoUrl = await knex.schema.hasColumn('investors', 'logo_url');
  if (!hasLogoUrl) {
    await knex.schema.alterTable('investors', (table) => {
      table.string('logo_url', 500).nullable();
    });
  }
};

exports.down = async function (knex) {
  const hasLogoUrl = await knex.schema.hasColumn('investors', 'logo_url');
  if (hasLogoUrl) {
    await knex.schema.alterTable('investors', (table) => {
      table.dropColumn('logo_url');
    });
  }
};
