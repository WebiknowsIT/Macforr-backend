exports.up = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.string('terms_url', 500).nullable();
    table.text('documents_note').nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.dropColumn('terms_url');
    table.dropColumn('documents_note');
  });
};
