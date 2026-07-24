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
  await knex.schema.alterTable('loan_applications', (table) => {
    table.dropIndex(['corporate_id']);
    table.dropIndex(['reference_code']);
    table.dropColumn('corporate_id');
    table.dropColumn('reference_code');
    table.dropColumn('authorized_profile_share');
  });

  await knex.schema.alterTable('loans', (table) => {
    table.dropIndex(['category']);
    table.dropIndex(['loan_type']);
    table.dropIndex(['display_order']);
    table.dropColumn('title');
    table.dropColumn('company_name');
    table.dropColumn('category');
    table.dropColumn('loan_type');
    table.dropColumn('max_funding');
    table.dropColumn('funding_text');
    table.dropColumn('processing_time');
    table.dropColumn('tags');
    table.dropColumn('flexibility');
    table.dropColumn('approval_score');
    table.dropColumn('badge');
    table.dropColumn('logo_url');
    table.dropColumn('description');
    table.dropColumn('min_cibil');
    table.dropColumn('charges');
    table.dropColumn('documents_required');
    table.dropColumn('loan_process');
    table.dropColumn('industries');
    table.dropColumn('display_order');
    table.dropColumn('is_featured');
  });
};
