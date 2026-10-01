exports.up = async function (knex) {
  const hasAnnouncements = await knex.schema.hasTable('corporate_announcements');
  if (!hasAnnouncements) {
    await knex.schema.createTable('corporate_announcements', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table.string('title', 180).notNullable();
      table.string('category', 40).notNullable();
      table.text('description').nullable();
      table.string('youtube_url', 500).nullable();
      table.enu('status', ['draft', 'published']).notNullable().defaultTo('draft');
      table.timestamp('published_at').nullable();
      table
        .bigInteger('created_by')
        .nullable()
        .references('id')
        .inTable('users');
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['corporate_id', 'status']);
      table.index(['published_at']);
    });
  }

  const hasAttachments = await knex.schema.hasTable('corporate_announcement_attachments');
  if (!hasAttachments) {
    await knex.schema.createTable('corporate_announcement_attachments', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('announcement_id')
        .notNullable()
        .references('id')
        .inTable('corporate_announcements')
        .onDelete('CASCADE');
      table.string('file_url', 500).notNullable();
      table.string('file_name', 255).notNullable();
      table.string('title', 255).nullable();
      table.string('mime_type', 120).nullable();
      table.integer('file_size').nullable();
      table.integer('display_order').notNullable().defaultTo(0);
      table.timestamps(true, true);
      table.index(['announcement_id']);
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_announcement_attachments');
  await knex.schema.dropTableIfExists('corporate_announcements');
};
