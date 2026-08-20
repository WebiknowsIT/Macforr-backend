exports.up = async function (knex) {
  const hasCin = await knex.schema.hasColumn('corporates', 'cin');
  const hasSebi = await knex.schema.hasColumn('corporates', 'is_sebi_registered');

  if (!hasCin || !hasSebi) {
    await knex.schema.alterTable('corporates', (table) => {
      if (!hasCin) {
        table.string('cin', 50).nullable();
      }
      if (!hasSebi) {
        table.boolean('is_sebi_registered').notNullable().defaultTo(false);
      }
    });
  }
};

exports.down = async function (knex) {
  const columns = ['is_sebi_registered', 'cin'];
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
