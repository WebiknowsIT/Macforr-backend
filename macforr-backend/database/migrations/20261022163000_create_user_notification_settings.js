exports.up = async function (knex) {
  if (await knex.schema.hasTable('user_notification_settings')) return;

  await knex.schema.createTable('user_notification_settings', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.boolean('push_enabled').notNullable().defaultTo(true);
    table.jsonb('disabled_options').notNullable().defaultTo(knex.raw("'[]'::jsonb"));
    table.timestamps(true, true);

    table.unique(['user_id'], { indexName: 'user_notification_settings_user_unique' });
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('user_notification_settings');
};
