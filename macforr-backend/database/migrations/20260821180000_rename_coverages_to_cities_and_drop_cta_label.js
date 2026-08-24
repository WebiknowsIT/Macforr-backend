/**
 * Rename coverages → cities for identification.
 * Also drop unused reel cta_label.
 */

exports.up = async function (knex) {
  if ((await knex.schema.hasTable('coverages')) && !(await knex.schema.hasTable('cities'))) {
    await knex.schema.renameTable('coverages', 'cities');
  }

  if (
    (await knex.schema.hasTable('corporate_coverages')) &&
    !(await knex.schema.hasTable('corporate_cities'))
  ) {
    await knex.schema.renameTable('corporate_coverages', 'corporate_cities');
  }

  if (
    (await knex.schema.hasTable('corporate_cities')) &&
    (await knex.schema.hasColumn('corporate_cities', 'coverage_id'))
  ) {
    await knex.schema.alterTable('corporate_cities', (table) => {
      table.renameColumn('coverage_id', 'city_id');
    });
  }

  if (await knex.schema.hasColumn('reels', 'cta_label')) {
    await knex.schema.alterTable('reels', (table) => {
      table.dropColumn('cta_label');
    });
  }
};

exports.down = async function (knex) {
  if (!(await knex.schema.hasColumn('reels', 'cta_label'))) {
    await knex.schema.alterTable('reels', (table) => {
      table.string('cta_label', 40).nullable();
    });
  }

  if (
    (await knex.schema.hasTable('corporate_cities')) &&
    (await knex.schema.hasColumn('corporate_cities', 'city_id'))
  ) {
    await knex.schema.alterTable('corporate_cities', (table) => {
      table.renameColumn('city_id', 'coverage_id');
    });
  }

  if (
    (await knex.schema.hasTable('corporate_cities')) &&
    !(await knex.schema.hasTable('corporate_coverages'))
  ) {
    await knex.schema.renameTable('corporate_cities', 'corporate_coverages');
  }

  if ((await knex.schema.hasTable('cities')) && !(await knex.schema.hasTable('coverages'))) {
    await knex.schema.renameTable('cities', 'coverages');
  }
};
