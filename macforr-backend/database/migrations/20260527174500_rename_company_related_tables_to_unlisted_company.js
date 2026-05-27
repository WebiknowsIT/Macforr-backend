exports.up = async function (knex) {
  await knex.schema.renameTable('company_fundamentals', 'unlisted_company_fundamentals');
  await knex.schema.renameTable('company_board_members', 'unlisted_company_board_members');
  await knex.schema.renameTable('company_documents', 'unlisted_company_documents');
  await knex.schema.renameTable('company_price_history', 'unlisted_company_price_history');
};

exports.down = async function (knex) {
  await knex.schema.renameTable('unlisted_company_price_history', 'company_price_history');
  await knex.schema.renameTable('unlisted_company_documents', 'company_documents');
  await knex.schema.renameTable('unlisted_company_board_members', 'company_board_members');
  await knex.schema.renameTable('unlisted_company_fundamentals', 'company_fundamentals');
};
