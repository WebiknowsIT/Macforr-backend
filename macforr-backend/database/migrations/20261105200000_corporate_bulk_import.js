exports.up = async function (knex) {
  // Imported companies may have no phone number.
  await knex.raw('ALTER TABLE users ALTER COLUMN phone DROP NOT NULL');

  if (!(await knex.schema.hasColumn('users', 'mpin_change_required'))) {
    await knex.schema.alterTable('users', (table) => {
      table.boolean('mpin_change_required').notNullable().defaultTo(false);
    });
  }

  if (!(await knex.schema.hasTable('corporate_import_batches'))) {
    await knex.schema.createTable('corporate_import_batches', (table) => {
      table.bigIncrements('id').primary();
      table.bigInteger('created_by').nullable().references('id').inTable('users').onDelete('SET NULL');
      table.string('file_name', 255).nullable();
      table.string('status', 20).notNullable().defaultTo('queued');
      table.integer('total_rows').notNullable().defaultTo(0);
      table.integer('processed_rows').notNullable().defaultTo(0);
      table.integer('created_count').notNullable().defaultTo(0);
      table.integer('skipped_count').notNullable().defaultTo(0);
      table.integer('failed_count').notNullable().defaultTo(0);
      table.text('error').nullable();
      table.timestamp('completed_at').nullable();
      table.timestamps(true, true);
    });
  }

  if (!(await knex.schema.hasTable('corporate_import_rows'))) {
    await knex.schema.createTable('corporate_import_rows', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('batch_id')
        .notNullable()
        .references('id')
        .inTable('corporate_import_batches')
        .onDelete('CASCADE');
      table.integer('row_number').notNullable();
      table.string('id_number', 40).nullable();
      table.string('status', 30).notNullable().defaultTo('pending');
      table.text('message').nullable();
      table.string('company_name', 255).nullable();
      table.string('email', 255).nullable();
      table.boolean('email_sent').notNullable().defaultTo(false);
      table.bigInteger('corporate_id').nullable().references('id').inTable('corporates').onDelete('SET NULL');
      table.bigInteger('user_id').nullable().references('id').inTable('users').onDelete('SET NULL');
      table.timestamps(true, true);
      table.index(['batch_id', 'row_number'], 'corporate_import_rows_batch_idx');
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_import_rows');
  await knex.schema.dropTableIfExists('corporate_import_batches');
  if (await knex.schema.hasColumn('users', 'mpin_change_required')) {
    await knex.schema.alterTable('users', (table) => {
      table.dropColumn('mpin_change_required');
    });
  }
};
