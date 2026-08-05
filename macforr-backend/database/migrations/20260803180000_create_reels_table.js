exports.up = async function (knex) {
  await knex.schema.createTable('reels', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.string('video_uri', 500).notNullable();
    table.boolean('sponsored').notNullable().defaultTo(false);
    table.enu('status', ['active', 'inactive']).notNullable().defaultTo('active');
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['corporate_id']);
    table.index(['status']);
    table.index(['sponsored']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('reels');
};
