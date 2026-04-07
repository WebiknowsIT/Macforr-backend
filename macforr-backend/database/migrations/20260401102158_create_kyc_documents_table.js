exports.up = function (knex) {
  return knex.schema.createTable('kyc_documents', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('kyc_request_id')
      .references('id')
      .inTable('kyc_requests');

    table.enu('document_type', [
      'pan',
      'aadhaar',
      'passport',
      'gst',
      'incorporation',
      'bank_proof'
    ]);

    table.string('document_number');
    table.string('file_url');

    table.enu('status', ['pending', 'approved', 'rejected']).defaultTo('pending');

    table.text('rejection_reason');

    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['kyc_request_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('kyc_documents');
};
