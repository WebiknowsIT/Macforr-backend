exports.up = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.string('mpin_hash').nullable();
    table.timestamp('mpin_set_at').nullable();
  });

  // Previous COMPLETED step was 5; new COMPLETED is 6 after MPIN_SET (5) was inserted.
  await knex('investors')
    .where({ signup_step: 5 })
    .whereNotNull('pan')
    .update({ signup_step: 6, updated_at: knex.fn.now() });
};

exports.down = async function (knex) {
  await knex('investors')
    .where({ signup_step: 6 })
    .update({ signup_step: 5, updated_at: knex.fn.now() });

  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('mpin_set_at');
    table.dropColumn('mpin_hash');
  });
};
