exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.integer('signup_step').notNullable().defaultTo(0);
    table.boolean('is_phone_verified').notNullable().defaultTo(false);
    table.boolean('is_email_verified').notNullable().defaultTo(false);
  });
};

exports.down = async function (knex) {
  const columns = ['is_email_verified', 'is_phone_verified', 'signup_step'];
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
