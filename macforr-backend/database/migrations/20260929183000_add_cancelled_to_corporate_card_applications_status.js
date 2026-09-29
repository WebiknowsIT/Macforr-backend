/**
 * Allow a corporate to cancel its own card application.
 */
exports.up = async function (knex) {
  await knex.raw(`
    ALTER TABLE corporate_card_applications
    DROP CONSTRAINT IF EXISTS corporate_card_applications_status_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_card_applications
    ADD CONSTRAINT corporate_card_applications_status_check
    CHECK (status IN (
      'applied',
      'under_review',
      'assigned',
      'rejected',
      'cancelled'
    ))
  `);
};

exports.down = async function (knex) {
  await knex('corporate_card_applications')
    .where({ status: 'cancelled' })
    .update({ status: 'rejected', rejection_reason: 'Cancelled by applicant (rollback)' });

  await knex.raw(`
    ALTER TABLE corporate_card_applications
    DROP CONSTRAINT IF EXISTS corporate_card_applications_status_check
  `);

  await knex.raw(`
    ALTER TABLE corporate_card_applications
    ADD CONSTRAINT corporate_card_applications_status_check
    CHECK (status IN (
      'applied',
      'under_review',
      'assigned',
      'rejected'
    ))
  `);
};
