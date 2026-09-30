exports.up = async function (knex) {
  if (!(await knex.schema.hasColumn('corporates', 'gstin'))) {
    await knex.schema.alterTable('corporates', (table) => {
      table.string('gstin', 15).nullable();
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('corporates', 'gstin')) {
    await knex.schema.alterTable('corporates', (table) => {
      table.dropColumn('gstin');
    });
  }
};
