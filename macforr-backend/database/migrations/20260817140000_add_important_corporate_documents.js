/**
 * Allow corporate_documents.type = important (multi-upload profile docs).
 * KYC types remain read-only via API rules; important docs can be added repeatedly.
 */
exports.up = async function (knex) {
  await knex.raw(`
    ALTER TABLE corporate_documents
    DROP CONSTRAINT IF EXISTS corporate_documents_type_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_documents
    ADD CONSTRAINT corporate_documents_type_check
    CHECK (type = ANY (ARRAY[
      'pan'::text,
      'gst'::text,
      'incorporation'::text,
      'bank_proof'::text,
      'important'::text
    ]))
  `);

  const hasLabel = await knex.schema.hasColumn('corporate_documents', 'label');
  if (!hasLabel) {
    await knex.schema.alterTable('corporate_documents', (table) => {
      table.string('label').nullable();
    });
  }
};

exports.down = async function (knex) {
  await knex('corporate_documents')
    .where({ type: 'important' })
    .whereNull('deleted_at')
    .update({ deleted_at: knex.fn.now(), updated_at: knex.fn.now() });

  const hasLabel = await knex.schema.hasColumn('corporate_documents', 'label');
  if (hasLabel) {
    await knex.schema.alterTable('corporate_documents', (table) => {
      table.dropColumn('label');
    });
  }

  await knex.raw(`
    ALTER TABLE corporate_documents
    DROP CONSTRAINT IF EXISTS corporate_documents_type_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_documents
    ADD CONSTRAINT corporate_documents_type_check
    CHECK (type = ANY (ARRAY[
      'pan'::text,
      'gst'::text,
      'incorporation'::text,
      'bank_proof'::text
    ]))
  `);
};
