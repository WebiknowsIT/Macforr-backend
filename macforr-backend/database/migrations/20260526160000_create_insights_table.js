exports.up = function (knex) {
  return knex.schema.createTable('insights', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('company_id')
      .nullable()
      .references('id')
      .inTable('companies');
    table
      .bigInteger('asset_id')
      .nullable()
      .references('id')
      .inTable('assets');
    table.string('title', 255).notNullable();
    table.text('summary').nullable();
    table.text('content').nullable();
    table.string('article_url', 500).nullable();
    table.string('thumbnail_url', 500).nullable();
    table.enu('status', ['draft', 'published']).defaultTo('draft');
    table.boolean('is_featured').defaultTo(false);
    table.timestamp('published_at').nullable();
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['company_id']);
    table.index(['asset_id']);
    table.index(['status']);
    table.index(['is_featured']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('insights');
};
