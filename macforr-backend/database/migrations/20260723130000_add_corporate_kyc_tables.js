exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.integer('kyc_step').notNullable().defaultTo(0);
    table.string('pan').nullable();
    table.string('aadhaar_masked').nullable();
  });

  await knex.schema.createTable('corporate_directors', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.string('full_name').notNullable();
    table.string('din').nullable();
    table.string('pan').nullable();
    table.string('email').nullable();
    table.string('phone').nullable();
    table.string('designation').nullable();
    table.boolean('is_authorized_person').notNullable().defaultTo(false);
    table.jsonb('meta').nullable();
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);
    table.index(['corporate_id']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_directors');

  const columns = ['aadhaar_masked', 'pan', 'kyc_step'];
  const toDrop = [];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      toDrop.push(column);
    }
  }

  if (toDrop.length) {
    await knex.schema.alterTable('corporates', (table) => {
      for (const column of toDrop) {
        table.dropColumn(column);
      }
    });
  }
};
