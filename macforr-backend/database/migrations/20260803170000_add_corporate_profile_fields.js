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
  await knex.schema.alterTable('corporates', (table) => {
    table.dropColumn('tagline');
    table.dropColumn('cover_image');
    table.dropColumn('description');
    table.dropColumn('established');
    table.dropColumn('website');
    table.dropColumn('linkedin');
    table.dropColumn('head_office');
    table.dropColumn('map_image');
    table.dropColumn('logo_url');
  });
};
