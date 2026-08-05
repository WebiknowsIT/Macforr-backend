function createLookupTable(knex, tableName) {
  return knex.schema.createTable(tableName, (table) => {
    table.bigIncrements('id').primary();
    table.string('name', 120).notNullable();
    table.string('slug', 140).notNullable().unique();
    table.text('description').nullable();
    table.integer('display_order').defaultTo(0);
    table.enu('status', ['active', 'inactive']).defaultTo('active');
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['status']);
    table.index(['display_order']);
  });
}

exports.up = async function (knex) {
  await createLookupTable(knex, 'industries');
  await createLookupTable(knex, 'business_types');
  await createLookupTable(knex, 'coverages');

  await knex.schema.createTable('sub_categories', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('industry_id')
      .nullable()
      .references('id')
      .inTable('industries')
      .onDelete('SET NULL');
    table.string('name', 120).notNullable();
    table.string('slug', 140).notNullable().unique();
    table.text('description').nullable();
    table.integer('display_order').defaultTo(0);
    table.enu('status', ['active', 'inactive']).defaultTo('active');
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['status']);
    table.index(['display_order']);
    table.index(['industry_id']);
  });

  await knex.schema.alterTable('corporates', (table) => {
    table
      .bigInteger('industry_id')
      .nullable()
      .references('id')
      .inTable('industries')
      .onDelete('SET NULL');
    table
      .bigInteger('sub_category_id')
      .nullable()
      .references('id')
      .inTable('sub_categories')
      .onDelete('SET NULL');
    table
      .bigInteger('business_type_id')
      .nullable()
      .references('id')
      .inTable('business_types')
      .onDelete('SET NULL');
    table.index(['industry_id']);
    table.index(['sub_category_id']);
    table.index(['business_type_id']);
  });

  await knex.schema.createTable('corporate_coverages', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .bigInteger('coverage_id')
      .notNullable()
      .references('id')
      .inTable('coverages')
      .onDelete('CASCADE');
    table.timestamps(true, true);
    table.unique(['corporate_id', 'coverage_id']);
    table.index(['corporate_id']);
    table.index(['coverage_id']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_coverages');

  const columns = ['industry_id', 'sub_category_id', 'business_type_id'];
  const toDrop = [];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      toDrop.push(column);
    }
  }

  if (toDrop.length) {
    await knex.schema.alterTable('corporates', (table) => {
      for (const column of toDrop) {
        table.dropColumn(column);
      }
    });
  }

  await knex.schema.dropTableIfExists('sub_categories');
  await knex.schema.dropTableIfExists('coverages');
  await knex.schema.dropTableIfExists('business_types');
  await knex.schema.dropTableIfExists('industries');
};
