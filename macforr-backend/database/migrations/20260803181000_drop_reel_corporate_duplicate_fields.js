exports.up = async function (knex) {
  const columns = ['location', 'category', 'description'];
  const toDrop = [];

  for (const column of columns) {
    if (await knex.schema.hasColumn('reels', column)) {
      toDrop.push(column);
    }
  }

  if (toDrop.length) {
    await knex.schema.alterTable('reels', (table) => {
      for (const column of toDrop) {
        table.dropColumn(column);
      }
    });
  }
};

exports.down = async function (knex) {
  await knex.schema.alterTable('reels', (table) => {
    table.string('location', 255).nullable();
    table.string('category', 120).nullable();
    table.text('description').nullable();
  });
};
