/**
 * Optional cover/avatar image for networking communities.
 */
exports.up = async function (knex) {
  const hasColumn = await knex.schema.hasColumn('networking_communities', 'image_url');
  if (!hasColumn) {
    await knex.schema.alterTable('networking_communities', (table) => {
      table.string('image_url', 500).nullable();
    });
  }
};

exports.down = async function (knex) {
  const hasColumn = await knex.schema.hasColumn('networking_communities', 'image_url');
  if (hasColumn) {
    await knex.schema.alterTable('networking_communities', (table) => {
      table.dropColumn('image_url');
    });
  }
};
