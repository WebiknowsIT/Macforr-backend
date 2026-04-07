exports.up = function (knex) {
  return knex.schema.createTable('announcements', (table) => {
    table.bigIncrements('id').primary();

    // 🏷️ Content
    table.string('title').notNullable();
    table.text('message').notNullable();

    // 🎯 Target audience
    table.enu('target_type', [
      'all',
      'investor',
      'corporate'
    ]).defaultTo('all');

    // 📊 Status lifecycle
    table.enu('status', [
      'draft',
      'scheduled',
      'published',
      'archived'
    ]).defaultTo('draft');

    // ⏰ Scheduling
    table.timestamp('scheduled_at').nullable();
    table.timestamp('published_at').nullable();

    // 📎 Extras
    table.string('image_url').nullable();
    table.string('cta_link').nullable();

    // 👁️ Visibility
    table.boolean('is_active').defaultTo(true);

    // 🧾 Audit
    table.bigInteger('created_by')
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .references('id')
      .inTable('users');

    // 🗑️ Soft delete
    table.timestamp('deleted_at').nullable();

    // ⏱️ Timestamps
    table.timestamps(true, true);

    // ⚡ Indexes
    table.index(['target_type']);
    table.index(['status']);
    table.index(['is_active']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('announcements');
};