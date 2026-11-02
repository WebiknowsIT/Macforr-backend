exports.up = async function (knex) {
  if (await knex.schema.hasTable('corporate_analytics_events')) return;

  await knex.schema.createTable('corporate_analytics_events', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('target_corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .bigInteger('reel_id')
      .nullable()
      .references('id')
      .inTable('reels')
      .onDelete('CASCADE');
    table.string('event_type', 40).notNullable();
    table.string('source', 40).nullable();
    table
      .bigInteger('actor_corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates')
      .onDelete('SET NULL');
    table.bigInteger('actor_user_id').nullable();
    table.jsonb('meta').nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());

    table.index(['target_corporate_id', 'event_type', 'created_at'], 'cae_target_type_time_idx');
    table.index(['reel_id', 'event_type', 'created_at'], 'cae_reel_type_time_idx');
    table.index(['actor_corporate_id', 'target_corporate_id', 'event_type', 'created_at'], 'cae_actor_dedupe_idx');
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_analytics_events');
};
