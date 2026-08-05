exports.up = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.integer('token_version').notNullable().defaultTo(0);
  });
};

exports.down = async function (knex) {
  const hasTokenVersion = await knex.schema.hasColumn('users', 'token_version');

  if (hasTokenVersion) {
    await knex.schema.alterTable('users', (table) => {
      table.dropColumn('token_version');
    });
  }
};
