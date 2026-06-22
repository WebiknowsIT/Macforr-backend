exports.up = async function (knex) {
  await knex.schema.renameTable('companies', 'unlisted_companies');
};

exports.down = async function (knex) {
  await knex.schema.renameTable('unlisted_companies', 'companies');
};
