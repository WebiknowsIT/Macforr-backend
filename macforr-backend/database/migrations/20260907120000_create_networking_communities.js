/**
 * Corporate networking communities: create groups, map companies as members,
 * post announcements with attachments, and scope sponsored reels to a community.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('networking_communities', (table) => {
    table.bigIncrements('id').primary();
    table.string('name', 120).notNullable();
    table.text('description').nullable();
    table
      .bigInteger('created_by_corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);
    table.index(['created_by_corporate_id']);
    table.index(['deleted_at']);
  });

  await knex.schema.createTable('networking_community_members', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('community_id')
      .notNullable()
      .references('id')
      .inTable('networking_communities')
      .onDelete('CASCADE');
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.enu('role', ['owner', 'admin', 'member']).notNullable().defaultTo('member');
    table
      .bigInteger('added_by_corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates')
      .onDelete('SET NULL');
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);
    table.unique(['community_id', 'corporate_id'], {
      indexName: 'networking_community_members_unique',
    });
    table.index(['community_id']);
    table.index(['corporate_id']);
    table.index(['role']);
  });

  await knex.schema.createTable('networking_community_posts', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('community_id')
      .notNullable()
      .references('id')
      .inTable('networking_communities')
      .onDelete('CASCADE');
    table
      .bigInteger('author_corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table.text('message').nullable();
    table.string('attachment_url', 500).nullable();
    table.enu('attachment_type', ['image', 'document']).nullable();
    table.string('attachment_name', 255).nullable();
    table.bigInteger('attachment_size').nullable();
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);
    table.index(['community_id']);
    table.index(['author_corporate_id']);
    table.index(['created_at']);
  });

  if (!(await knex.schema.hasColumn('reels', 'visibility_scope'))) {
    await knex.schema.alterTable('reels', (table) => {
      table.string('visibility_scope', 20).notNullable().defaultTo('public');
      table
        .bigInteger('community_id')
        .nullable()
        .references('id')
        .inTable('networking_communities')
        .onDelete('SET NULL');
      table.index(['visibility_scope']);
      table.index(['community_id']);
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('reels', 'visibility_scope')) {
    await knex.schema.alterTable('reels', (table) => {
      table.dropIndex(['community_id']);
      table.dropIndex(['visibility_scope']);
      table.dropColumn('community_id');
      table.dropColumn('visibility_scope');
    });
  }

  await knex.schema.dropTableIfExists('networking_community_posts');
  await knex.schema.dropTableIfExists('networking_community_members');
  await knex.schema.dropTableIfExists('networking_communities');
};
