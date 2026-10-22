exports.up = async function (knex) {
  if (!(await knex.schema.hasColumn('notifications', 'read_at'))) {
    await knex.schema.alterTable('notifications', (table) => {
      table.timestamp('read_at').nullable();
      table.index(['user_id', 'is_read'], 'notifications_user_is_read_idx');
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasColumn('notifications', 'read_at')) {
    await knex.schema.alterTable('notifications', (table) => {
      table.dropIndex(['user_id', 'is_read'], 'notifications_user_is_read_idx');
      table.dropColumn('read_at');
    });
  }
};
