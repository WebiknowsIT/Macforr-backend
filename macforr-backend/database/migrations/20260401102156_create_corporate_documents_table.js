exports.up = function (knex) {
  return knex.schema.createTable('corporate_documents', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('corporate_id').references('id').inTable('corporates').onDelete('CASCADE');

    table.enu('type', ['pan', 'gst', 'incorporation', 'bank_proof']);

    table.string('document_number');
    table.string('file_url');

    table.enu('status', ['pending', 'approved', 'rejected']).defaultTo('pending');

    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['corporate_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('corporate_documents');
};