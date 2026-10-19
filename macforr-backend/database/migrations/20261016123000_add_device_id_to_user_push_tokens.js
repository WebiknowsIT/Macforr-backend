exports.up = async function (knex) {
  const hasDeviceId = await knex.schema.hasColumn('user_push_tokens', 'device_id');
  if (!hasDeviceId) {
    await knex.schema.alterTable('user_push_tokens', (table) => {
      table.string('device_id', 128).nullable();
      table.string('app_type', 32).nullable();
      table.index(['user_id', 'device_id'], 'user_push_tokens_user_device_idx');
      table.index(['app_type'], 'user_push_tokens_app_type_idx');
    });
  }
};

exports.down = async function (knex) {
  const hasDeviceId = await knex.schema.hasColumn('user_push_tokens', 'device_id');
  if (hasDeviceId) {
    await knex.schema.alterTable('user_push_tokens', (table) => {
      table.dropIndex(['user_id', 'device_id'], 'user_push_tokens_user_device_idx');
      table.dropIndex(['app_type'], 'user_push_tokens_app_type_idx');
      table.dropColumn('device_id');
      table.dropColumn('app_type');
    });
  }
};
