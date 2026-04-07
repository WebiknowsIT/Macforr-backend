exports.up = function (knex) {
  return knex.schema.createTable('corporates', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id').references('id').inTable('users');

    table.string('company_name');
    table.string('registration_number');
    table.string('company_type');
    
    table.text('address');
    table.integer('step_completed').defaultTo(1);

    table.enu('status', ['active', 'inactive', 'blocked', 'pending']);
    table.enu('kyc_status', ['pending', 'approved', 'rejected']).defaultTo('pending');

    table.timestamps(true, true);

    table.bigInteger("created_by").references("id").inTable("users").nullable();
    table.bigInteger("updated_by").references("id").inTable("users").nullable();

    table.timestamp("deleted_at").nullable();

    table.index(['user_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('corporates');
};