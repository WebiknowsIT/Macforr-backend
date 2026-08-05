exports.up = async function (knex) {
  await knex.schema.alterTable('reels', (table) => {
    table.dropColumn('location');
    table.dropColumn('category');
    table.dropColumn('description');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('reels', (table) => {
    table.string('location', 255).nullable();
    table.string('category', 120).nullable();
    table.text('description').nullable();
  });
};
