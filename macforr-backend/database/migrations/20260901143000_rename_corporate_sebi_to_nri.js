exports.up = async function (knex) {
  const hasSebi = await knex.schema.hasColumn('corporates', 'is_sebi_registered');
  const hasNri = await knex.schema.hasColumn('corporates', 'is_nri');

  if (hasSebi && !hasNri) {
    await knex.schema.alterTable('corporates', (table) => {
      table.renameColumn('is_sebi_registered', 'is_nri');
    });
  } else if (!hasNri) {
    await knex.schema.alterTable('corporates', (table) => {
      table.boolean('is_nri').notNullable().defaultTo(false);
    });
  }
};

exports.down = async function (knex) {
  const hasNri = await knex.schema.hasColumn('corporates', 'is_nri');
  const hasSebi = await knex.schema.hasColumn('corporates', 'is_sebi_registered');

  if (hasNri && !hasSebi) {
    await knex.schema.alterTable('corporates', (table) => {
      table.renameColumn('is_nri', 'is_sebi_registered');
    });
  } else if (hasNri) {
    await knex.schema.alterTable('corporates', (table) => {
      table.dropColumn('is_nri');
    });
  }
};
