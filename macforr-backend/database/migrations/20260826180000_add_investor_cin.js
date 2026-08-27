exports.up = async function (knex) {
  const hasCin = await knex.schema.hasColumn('investors', 'cin');

  if (!hasCin) {
    await knex.schema.alterTable('investors', (table) => {
      table.string('cin', 30).nullable();
    });
  }
};

exports.down = async function (knex) {
  const hasCin = await knex.schema.hasColumn('investors', 'cin');

  if (hasCin) {
    await knex.schema.alterTable('investors', (table) => {
      table.dropColumn('cin');
    });
  }
};
