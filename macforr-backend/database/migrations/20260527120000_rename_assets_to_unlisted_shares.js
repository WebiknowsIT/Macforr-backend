exports.up = async function (knex) {
  const hasAssets = await knex.schema.hasTable('assets');
  if (hasAssets) {
    await knex.schema.renameTable('assets', 'unlisted_shares');
  }

  const hasPricing = await knex.schema.hasTable('asset_pricing_tiers');
  if (hasPricing) {
    await knex.schema.renameTable(
      'asset_pricing_tiers',
      'unlisted_share_pricing_tiers'
    );
  }
};

exports.down = async function (knex) {
  const hasPricing = await knex.schema.hasTable('unlisted_share_pricing_tiers');
  if (hasPricing) {
    await knex.schema.renameTable(
      'unlisted_share_pricing_tiers',
      'asset_pricing_tiers'
    );
  }

  const hasShares = await knex.schema.hasTable('unlisted_shares');
  if (hasShares) {
    await knex.schema.renameTable('unlisted_shares', 'assets');
  }
};
