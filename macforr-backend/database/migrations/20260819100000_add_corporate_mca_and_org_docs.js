/**
 * MCA company-details fields on corporates, plus org-doc types for onboarding.
 */
exports.up = async function (knex) {
  const columns = [
    ['roc_code', (table) => table.string('roc_code', 100).nullable()],
    ['company_category', (table) => table.string('company_category', 120).nullable()],
    ['class_of_company', (table) => table.string('class_of_company', 80).nullable()],
    ['company_sub_category', (table) => table.string('company_sub_category', 120).nullable()],
    ['authorized_capital', (table) => table.string('authorized_capital', 40).nullable()],
    ['paid_up_capital', (table) => table.string('paid_up_capital', 40).nullable()],
    ['number_of_members', (table) => table.integer('number_of_members').nullable()],
    ['date_of_incorporation', (table) => table.date('date_of_incorporation').nullable()],
    ['listed_status', (table) => table.string('listed_status', 40).nullable()],
    ['mca_company_status', (table) => table.string('mca_company_status', 80).nullable()],
    ['status_under_cirp', (table) => table.string('status_under_cirp', 80).nullable()],
    ['last_agm_date', (table) => table.date('last_agm_date').nullable()],
    ['last_bs_date', (table) => table.date('last_bs_date').nullable()],
    ['mca_email', (table) => table.string('mca_email', 255).nullable()],
    ['address_other_than_ro', (table) => table.text('address_other_than_ro').nullable()],
    ['company_details', (table) => table.jsonb('company_details').nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('corporates', name))) {
      await knex.schema.alterTable('corporates', (table) => addColumn(table));
    }
  }

  await knex.raw(`
    ALTER TABLE corporate_documents
    DROP CONSTRAINT IF EXISTS corporate_documents_type_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_documents
    ADD CONSTRAINT corporate_documents_type_check
    CHECK (type = ANY (ARRAY[
      'pan'::text,
      'gst'::text,
      'incorporation'::text,
      'bank_proof'::text,
      'important'::text,
      'iec'::text,
      'msme'::text,
      'other'::text
    ]))
  `);
};

exports.down = async function (knex) {
  await knex('corporate_documents')
    .whereIn('type', ['iec', 'msme', 'other'])
    .whereNull('deleted_at')
    .update({ deleted_at: knex.fn.now(), updated_at: knex.fn.now() });

  await knex.raw(`
    ALTER TABLE corporate_documents
    DROP CONSTRAINT IF EXISTS corporate_documents_type_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_documents
    ADD CONSTRAINT corporate_documents_type_check
    CHECK (type = ANY (ARRAY[
      'pan'::text,
      'gst'::text,
      'incorporation'::text,
      'bank_proof'::text,
      'important'::text
    ]))
  `);

  const columns = [
    'company_details',
    'address_other_than_ro',
    'mca_email',
    'last_bs_date',
    'last_agm_date',
    'status_under_cirp',
    'mca_company_status',
    'listed_status',
    'date_of_incorporation',
    'number_of_members',
    'paid_up_capital',
    'authorized_capital',
    'company_sub_category',
    'class_of_company',
    'company_category',
    'roc_code',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      await knex.schema.alterTable('corporates', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
