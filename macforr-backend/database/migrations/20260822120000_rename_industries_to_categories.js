async function renameTableIfNeeded(knex, from, to) {
  if ((await knex.schema.hasTable(from)) && !(await knex.schema.hasTable(to))) {
    await knex.schema.renameTable(from, to);
  }
}

async function renameColumnIfNeeded(knex, table, from, to) {
  if (
    (await knex.schema.hasTable(table)) &&
    (await knex.schema.hasColumn(table, from)) &&
    !(await knex.schema.hasColumn(table, to))
  ) {
    await knex.schema.alterTable(table, (t) => {
      t.renameColumn(from, to);
    });
  }
}

exports.up = async function (knex) {
  await renameTableIfNeeded(knex, 'industries', 'categories');
  await renameTableIfNeeded(knex, 'sub_categories', 'subcategories');

  await renameColumnIfNeeded(knex, 'subcategories', 'industry_id', 'category_id');
  await renameColumnIfNeeded(knex, 'corporates', 'industry_id', 'category_id');
  await renameColumnIfNeeded(knex, 'corporates', 'sub_category_id', 'subcategory_id');
  await renameColumnIfNeeded(knex, 'reel_campaigns', 'industry_id', 'category_id');
  await renameColumnIfNeeded(knex, 'reel_campaigns', 'sub_category_id', 'subcategory_id');
};

exports.down = async function (knex) {
  await renameColumnIfNeeded(knex, 'reel_campaigns', 'subcategory_id', 'sub_category_id');
  await renameColumnIfNeeded(knex, 'reel_campaigns', 'category_id', 'industry_id');
  await renameColumnIfNeeded(knex, 'corporates', 'subcategory_id', 'sub_category_id');
  await renameColumnIfNeeded(knex, 'corporates', 'category_id', 'industry_id');
  await renameColumnIfNeeded(knex, 'subcategories', 'category_id', 'industry_id');

  await renameTableIfNeeded(knex, 'subcategories', 'sub_categories');
  await renameTableIfNeeded(knex, 'categories', 'industries');
};
