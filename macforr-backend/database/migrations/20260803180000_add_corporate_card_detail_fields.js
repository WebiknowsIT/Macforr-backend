exports.up = async function (knex) {
  await knex.schema.alterTable('corporate_cards', (table) => {
    table.string('terms_url', 500).nullable();
    table.text('documents_note').nullable();
  });
};

exports.down = async function (knex) {
  const hasTermsUrl = await knex.schema.hasColumn('corporate_cards', 'terms_url');
  const hasDocumentsNote = await knex.schema.hasColumn('corporate_cards', 'documents_note');

  if (hasTermsUrl || hasDocumentsNote) {
    await knex.schema.alterTable('corporate_cards', (table) => {
      if (hasTermsUrl) {
        table.dropColumn('terms_url');
      }
      if (hasDocumentsNote) {
        table.dropColumn('documents_note');
      }
    });
  }
};
