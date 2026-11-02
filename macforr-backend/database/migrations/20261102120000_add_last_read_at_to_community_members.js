exports.up = async function (knex) {
  if (await knex.schema.hasColumn('networking_community_members', 'last_read_at')) return;

  await knex.schema.alterTable('networking_community_members', (table) => {
    table.timestamp('last_read_at').nullable();
  });

  // Existing members start with nothing unread.
  await knex('networking_community_members').update({ last_read_at: knex.fn.now() });
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('networking_community_members', 'last_read_at')) {
    await knex.schema.alterTable('networking_community_members', (table) => {
      table.dropColumn('last_read_at');
    });
  }
};
