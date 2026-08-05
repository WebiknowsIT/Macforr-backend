exports.up = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.string('logo_url', 500).nullable();
    table.string('card_image_url', 500).nullable();
  });
};

exports.down = async function (knex) {
  const hasLogoUrl = await knex.schema.hasColumn('corporate_cards', 'logo_url');
  const hasCardImageUrl = await knex.schema.hasColumn('corporate_cards', 'card_image_url');

  if (hasLogoUrl || hasCardImageUrl) {
    await knex.schema.alterTable('corporate_cards', (table) => {
      if (hasLogoUrl) {
        table.dropColumn('logo_url');
      }
      if (hasCardImageUrl) {
        table.dropColumn('card_image_url');
      }
    });
  }
};
