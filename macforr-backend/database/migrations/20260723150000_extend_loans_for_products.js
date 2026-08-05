exports.up = async function (knex) {
  await knex.schema.alterTable('loans', (table) => {
    table.string('title', 255).nullable();
    table.string('company_name', 255).nullable();
    table.string('category', 100).nullable();
    table.string('loan_type', 100).nullable();
    table.decimal('max_funding', 14, 2).nullable();
    table.string('funding_text', 255).nullable();
    table.string('processing_time', 100).nullable();
    table.jsonb('tags').nullable();
    table.integer('flexibility').nullable();
    table.integer('approval_score').nullable();
    table.string('badge', 100).nullable();
    table.string('logo_url', 500).nullable();
    table.text('description').nullable();
    table.integer('min_cibil').nullable();
    table.jsonb('charges').nullable();
    table.jsonb('documents_required').nullable();
    table.jsonb('loan_process').nullable();
    table.jsonb('industries').nullable();
    table.integer('display_order').defaultTo(0);
    table.boolean('is_featured').defaultTo(false);

    table.index(['category']);
    table.index(['loan_type']);
    table.index(['display_order']);
  });

  await knex.schema.alterTable('loan_applications', (table) => {
    table.bigInteger('corporate_id').nullable().references('id').inTable('corporates');
    table.string('reference_code', 50).nullable();
    table.boolean('authorized_profile_share').defaultTo(false);

    table.index(['corporate_id']);
    table.index(['reference_code']);
  });

  await knex.raw(`
    ALTER TABLE loans
    ALTER COLUMN principal_amount DROP NOT NULL,
    ALTER COLUMN interest_rate DROP NOT NULL,
    ALTER COLUMN tenure_months DROP NOT NULL
  `);
};

exports.down = async function (knex) {
  const appColumns = ['corporate_id', 'reference_code', 'authorized_profile_share'];
  const appToDrop = [];

  for (const column of appColumns) {
    if (await knex.schema.hasColumn('loan_applications', column)) {
      appToDrop.push(column);
    }
  }

  if (appToDrop.length) {
    await knex.schema.alterTable('loan_applications', (table) => {
      if (appToDrop.includes('corporate_id')) {
        table.dropIndex(['corporate_id']);
      }
      if (appToDrop.includes('reference_code')) {
        table.dropIndex(['reference_code']);
      }
      for (const column of appToDrop) {
        table.dropColumn(column);
      }
    });
  }

  const loanColumns = [
    'title',
    'company_name',
    'category',
    'loan_type',
    'max_funding',
    'funding_text',
    'processing_time',
    'tags',
    'flexibility',
    'approval_score',
    'badge',
    'logo_url',
    'description',
    'min_cibil',
    'charges',
    'documents_required',
    'loan_process',
    'industries',
    'display_order',
    'is_featured',
  ];
  const loanToDrop = [];

  for (const column of loanColumns) {
    if (await knex.schema.hasColumn('loans', column)) {
      loanToDrop.push(column);
    }
  }

  if (loanToDrop.length) {
    await knex.schema.alterTable('loans', (table) => {
      if (loanToDrop.includes('category')) {
        table.dropIndex(['category']);
      }
      if (loanToDrop.includes('loan_type')) {
        table.dropIndex(['loan_type']);
      }
      if (loanToDrop.includes('display_order')) {
        table.dropIndex(['display_order']);
      }
      for (const column of loanToDrop) {
        table.dropColumn(column);
      }
    });
  }
};
