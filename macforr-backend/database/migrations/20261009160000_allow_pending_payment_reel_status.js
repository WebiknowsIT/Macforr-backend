/**
 * Public reel campaigns stay unpaid until Razorpay captures payment.
 */
exports.up = async function up(knex) {
  await knex.raw(`
    ALTER TABLE reels
    DROP CONSTRAINT IF EXISTS reels_status_check
  `);

  await knex.raw(`
    ALTER TABLE reels
    ADD CONSTRAINT reels_status_check
    CHECK (status IN (
      'active',
      'inactive',
      'draft',
      'pending_review',
      'pending_payment',
      'completed',
      'cancelled'
    ))
  `);
};

exports.down = async function down(knex) {
  await knex('reels').where({ status: 'pending_payment' }).update({ status: 'draft' });

  await knex.raw(`
    ALTER TABLE reels
    DROP CONSTRAINT IF EXISTS reels_status_check
  `);

  await knex.raw(`
    ALTER TABLE reels
    ADD CONSTRAINT reels_status_check
    CHECK (status IN (
      'active',
      'inactive',
      'draft',
      'pending_review',
      'completed',
      'cancelled'
    ))
  `);
};
