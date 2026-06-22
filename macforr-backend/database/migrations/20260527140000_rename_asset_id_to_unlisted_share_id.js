/**
 * Rename asset_id columns to unlisted_share_id on tables tied to unlisted shares.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('transactions', (table) => {
    table.renameColumn('asset_id', 'unlisted_share_id');
  });
  await knex.schema.alterTable('insights', (table) => {
    table.renameColumn('asset_id', 'unlisted_share_id');
  });
  await knex.schema.alterTable('unlisted_share_pricing_tiers', (table) => {
    table.renameColumn('asset_id', 'unlisted_share_id');
  });
  await knex.schema.alterTable('company_price_history', (table) => {
    table.renameColumn('asset_id', 'unlisted_share_id');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('company_price_history', (table) => {
    table.renameColumn('unlisted_share_id', 'asset_id');
  });
  await knex.schema.alterTable('unlisted_share_pricing_tiers', (table) => {
    table.renameColumn('unlisted_share_id', 'asset_id');
  });
  await knex.schema.alterTable('insights', (table) => {
    table.renameColumn('unlisted_share_id', 'asset_id');
  });
  await knex.schema.alterTable('transactions', (table) => {
    table.renameColumn('unlisted_share_id', 'asset_id');
  });
};
