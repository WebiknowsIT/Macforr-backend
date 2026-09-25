/**
 * Allow corporate loan applications to be cancelled by the applicant.
 */
exports.up = async function (knex) {
  await knex.raw(`
    ALTER TABLE loan_applications
    DROP CONSTRAINT IF EXISTS loan_applications_status_check
  `);

  await knex.raw(`
    ALTER TABLE loan_applications
    ADD CONSTRAINT loan_applications_status_check
    CHECK (status IN (
      'applied',
      'under_review',
      'approved',
      'rejected',
      'disbursed',
      'active',
      'closed',
      'cancelled'
    ))
  `);
};

exports.down = async function (knex) {
  await knex('loan_applications')
    .where({ status: 'cancelled' })
    .update({ status: 'rejected', rejection_reason: 'Cancelled by applicant (rollback)' });

  await knex.raw(`
    ALTER TABLE loan_applications
    DROP CONSTRAINT IF EXISTS loan_applications_status_check
  `);

  await knex.raw(`
    ALTER TABLE loan_applications
    ADD CONSTRAINT loan_applications_status_check
    CHECK (status IN (
      'applied',
      'under_review',
      'approved',
      'rejected',
      'disbursed',
      'active',
      'closed'
    ))
  `);
};
