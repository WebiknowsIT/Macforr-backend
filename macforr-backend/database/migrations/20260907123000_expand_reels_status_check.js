/**
 * Reel campaigns expire to status=completed, but reels_status_check only
 * allowed active|inactive (from original enu). Expand to campaign lifecycle.
 */
exports.up = async function (knex) {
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

exports.down = async function (knex) {
  await knex('reels')
    .whereIn('status', ['draft', 'pending_review', 'completed', 'cancelled'])
    .update({ status: 'inactive' });

  await knex.raw(`
    ALTER TABLE reels
    DROP CONSTRAINT IF EXISTS reels_status_check
  `);

  await knex.raw(`
    ALTER TABLE reels
    ADD CONSTRAINT reels_status_check
    CHECK (status IN ('active', 'inactive'))
  `);
};
