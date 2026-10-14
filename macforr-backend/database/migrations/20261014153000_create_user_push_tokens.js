exports.up = async function (knex) {
  await knex.schema.createTable('user_push_tokens', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.text('token').notNullable();
    table.string('platform', 32).nullable();
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.unique(['token'], { indexName: 'user_push_tokens_token_unique' });
    table.index(['user_id']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('user_push_tokens');
};
