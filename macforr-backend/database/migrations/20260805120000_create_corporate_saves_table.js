exports.up = async function (knex) {
  await knex.schema.createTable('corporate_saves', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('saver_corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .enu('type', ['profile', 'media'])
      .notNullable()
      .defaultTo('profile');
    table
      .bigInteger('saved_corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .bigInteger('reel_id')
      .nullable()
      .references('id')
      .inTable('reels')
      .onDelete('CASCADE');
    table.timestamps(true, true);
    table.index(['saver_corporate_id']);
    table.index(['type']);
    table.index(['saved_corporate_id']);
    table.index(['reel_id']);
    table.unique(['saver_corporate_id', 'saved_corporate_id'], {
      indexName: 'corporate_saves_profile_unique',
    });
    table.unique(['saver_corporate_id', 'reel_id'], {
      indexName: 'corporate_saves_media_unique',
    });
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_saves');
};
