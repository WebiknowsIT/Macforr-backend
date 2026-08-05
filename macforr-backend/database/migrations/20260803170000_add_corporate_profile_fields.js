exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.string('tagline', 255).nullable();
    table.string('cover_image', 500).nullable();
    table.text('description').nullable();
    table.string('established', 20).nullable();
    table.string('website', 255).nullable();
    table.string('linkedin', 255).nullable();
    table.text('head_office').nullable();
    table.string('map_image', 500).nullable();
    table.string('logo_url', 500).nullable();
  });
};

exports.down = async function (knex) {
  const columns = [
    'tagline',
    'cover_image',
    'description',
    'established',
    'website',
    'linkedin',
    'head_office',
    'map_image',
    'logo_url',
  ];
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
};
