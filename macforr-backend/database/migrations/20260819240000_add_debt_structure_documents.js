/**
 * Debt Structure onboarding documents (CIBIL, credit files, supporting docs).
 */
exports.up = async function (knex) {
  if (await knex.schema.hasTable('corporate_debt_documents')) return;

  await knex.schema.createTable('corporate_debt_documents', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.string('category', 40).notNullable();
    table.string('document_type', 60).notNullable();
    table.string('label', 255).nullable();
    table.string('file_url', 500).notNullable();
    table.string('file_name', 255).nullable();
    table.integer('file_size').nullable();
    table.string('mime_type', 120).nullable();
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);
    table.index(['corporate_id']);
    table.index(['category']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_debt_documents');
};
