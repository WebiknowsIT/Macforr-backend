exports.up = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.string('logo_url', 500).nullable();
    table.string('card_image_url', 500).nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.dropColumn('logo_url');
    table.dropColumn('card_image_url');
  });
};
