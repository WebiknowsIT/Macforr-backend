exports.up = async function (knex) {
  await knex.schema.createTable('order_application_documents', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .enu('application_type', ['loan', 'corporate_card'])
      .notNullable();
    table.bigInteger('application_id').notNullable();
    table.string('document_key', 100).notNullable();
    table.string('document_label').notNullable();
    table.string('file_name').nullable();
    table.string('file_path').nullable();
    table.string('mime_type', 100).nullable();
    table.integer('file_size').nullable();
    table
      .enu('status', ['required', 'uploaded', 'submitted'])
      .notNullable()
      .defaultTo('required');
    table.bigInteger('uploaded_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['corporate_id']);
    table.index(['application_type', 'application_id']);
    table.unique(['application_type', 'application_id', 'document_key'], {
      indexName: 'order_docs_app_key_unique',
    });
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('order_application_documents');
};
