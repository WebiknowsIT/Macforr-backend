/**
 * Corporate networking: report a reel (spam, scam, harassment, etc.).
 */
exports.up = async function (knex) {
  if (await knex.schema.hasTable('reel_reports')) {
    return;
  }

  await knex.schema.createTable('reel_reports', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('reel_id')
      .notNullable()
      .references('id')
      .inTable('reels')
      .onDelete('CASCADE');
    table
      .bigInteger('reporter_corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .bigInteger('reporter_user_id')
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('SET NULL');
    table.string('reason', 40).notNullable();
    table.string('description', 500).notNullable();
    table.string('status', 20).notNullable().defaultTo('pending');
    table.timestamps(true, true);
    table.index(['reel_id']);
    table.index(['reporter_corporate_id']);
    table.index(['status']);
    table.unique(['reel_id', 'reporter_corporate_id'], {
      indexName: 'reel_reports_reel_reporter_unique',
    });
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('reel_reports');
};
