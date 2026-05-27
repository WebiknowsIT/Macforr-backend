exports.up = async function (knex) {
  await knex.schema.alterTable('unlisted_shares', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });

  await knex.schema.alterTable('insights', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });

  await knex.schema.alterTable('unlisted_company_fundamentals', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });

  await knex.schema.alterTable('unlisted_company_board_members', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });

  await knex.schema.alterTable('unlisted_company_documents', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });

  await knex.schema.alterTable('unlisted_company_price_history', (table) => {
    table.renameColumn('company_id', 'unlisted_company_id');
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('unlisted_company_price_history', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });

  await knex.schema.alterTable('unlisted_company_documents', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });

  await knex.schema.alterTable('unlisted_company_board_members', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });

  await knex.schema.alterTable('unlisted_company_fundamentals', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });

  await knex.schema.alterTable('insights', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });

  await knex.schema.alterTable('unlisted_shares', (table) => {
    table.renameColumn('unlisted_company_id', 'company_id');
  });
};
