exports.up = function (knex) {
  return knex.schema.createTable('services', (table) => {
    table.bigIncrements('id').primary();

    table.enu('user_type', [
      'investor',
      'corporate'
    ]).notNullable();

    table.string('name');
    table.boolean('is_enabled').defaultTo(true);

    table.jsonb('config');

    table.enu('status', ['active', 'inactive','deleted']).defaultTo('active');

    table.timestamps(true, true);
        
    table.bigInteger("created_by").references("id").inTable("users").nullable();
    table.bigInteger("updated_by").references("id").inTable("users").nullable();

    table.timestamp('deleted_at').nullable();
    
    table.index(['user_type']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('services');
};