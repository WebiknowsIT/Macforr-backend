exports.up = function (knex) {
  return knex.schema.createTable('investors', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id').references('id').inTable('users');

    table.string('first_name');
    table.string('middle_name');
    table.string('last_name');

    table.date('dob');
    table.string('pan');
    table.string('aadhaar');

    table.string('risk_profile');

    table.boolean('is_email_verified').defaultTo(false);
    table.boolean('is_phone_verified').defaultTo(false);
    table.enu('kyc_status', ['pending', 'approved', 'rejected']).defaultTo('pending');

    table.enu('status', ['active', 'inactive', 'blocked', 'pending']);

    table.timestamps(true, true);
    
    table.bigInteger("created_by").references("id").inTable("users").nullable();
    table.bigInteger("updated_by").references("id").inTable("users").nullable();

    table.timestamp("deleted_at").nullable();

    table.index(['user_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('investors');
};