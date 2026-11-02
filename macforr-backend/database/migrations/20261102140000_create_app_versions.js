exports.up = async function (knex) {
  if (await knex.schema.hasTable('app_versions')) return;

  await knex.schema.createTable('app_versions', (table) => {
    table.bigIncrements('id').primary();
    table.string('app', 32).notNullable();
    table.string('latest_version', 20).notNullable().defaultTo('1.0.0');
    table.string('minimum_version', 20).notNullable().defaultTo('1.0.0');
    table.boolean('force_update').notNullable().defaultTo(false);
    table.string('android_url', 500).nullable();
    table.string('ios_url', 500).nullable();
    table.text('release_notes').nullable();
    table.timestamps(true, true);

    table.unique(['app'], { indexName: 'app_versions_app_unique' });
  });

  await knex('app_versions').insert([
    {
      app: 'corporate',
      android_url: 'https://play.google.com/store/apps/details?id=com.macforr.corporate',
    },
    { app: 'investor' },
  ]);
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('app_versions');
};
