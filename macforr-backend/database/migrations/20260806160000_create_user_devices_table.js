exports.up = async function (knex) {
  await knex.schema.createTable('user_devices', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('device_id', 128).notNullable();
    table.string('device_name').nullable();
    table.string('platform', 32).nullable(); // ios | android | web
    table.text('public_key').nullable(); // PEM / SPKI for challenge-response
    table.boolean('biometric_enabled').notNullable().defaultTo(false);
    table
      .enu('status', ['active', 'revoked'])
      .notNullable()
      .defaultTo('active');
    table.string('challenge_nonce', 128).nullable();
    table.timestamp('challenge_expires_at').nullable();
    table.timestamp('last_used_at').nullable();
    table.string('ip_address').nullable();
    table.string('user_agent').nullable();
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.unique(['user_id', 'device_id'], {
      indexName: 'user_devices_user_device_unique',
    });
    table.index(['user_id']);
    table.index(['device_id']);
    table.index(['status']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('user_devices');
};
