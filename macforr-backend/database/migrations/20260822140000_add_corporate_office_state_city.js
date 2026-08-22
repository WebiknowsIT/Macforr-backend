async function addFkIfMissing(knex, tableName, column, references) {
  if (await knex.schema.hasColumn(tableName, column)) {
    return;
  }

  await knex.schema.alterTable(tableName, (table) => {
    table
      .bigInteger(column)
      .nullable()
      .references('id')
      .inTable(references)
      .onDelete('SET NULL');
    table.index([column]);
  });
}

exports.up = async function (knex) {
  await addFkIfMissing(knex, 'corporates', 'state_id', 'states');
  await addFkIfMissing(knex, 'corporates', 'city_id', 'cities');
};

exports.down = async function (knex) {
  for (const column of ['city_id', 'state_id']) {
    if (await knex.schema.hasColumn('corporates', column)) {
      await knex.schema.alterTable('corporates', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
