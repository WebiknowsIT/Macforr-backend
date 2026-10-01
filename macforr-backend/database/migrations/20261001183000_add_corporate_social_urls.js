exports.up = async function (knex) {
  const columns = [
    ['youtube_url', (table) => table.string('youtube_url', 255).nullable()],
    ['instagram_url', (table) => table.string('instagram_url', 255).nullable()],
    ['facebook_url', (table) => table.string('facebook_url', 255).nullable()],
    ['x_url', (table) => table.string('x_url', 255).nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('corporates', name))) {
      await knex.schema.alterTable('corporates', (table) => addColumn(table));
    }
  }
};

exports.down = async function (knex) {
  const columns = ['x_url', 'facebook_url', 'instagram_url', 'youtube_url'];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      await knex.schema.alterTable('corporates', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
