/**
 * Mark corporates with completed onboarding as profile-verified
 * so Discover + profile header stay in sync for existing accounts.
 */
exports.up = async function (knex) {
  await knex.raw(`
    UPDATE corporates c
    SET is_profile_verified = true,
        updated_at = NOW()
    WHERE COALESCE(c.is_profile_verified, false) = false
      AND c.deleted_at IS NULL
      AND EXISTS (
        SELECT 1
        FROM kyc_requests kr
        WHERE kr.user_id = c.user_id
          AND kr.user_type = 'corporate'
          AND kr.deleted_at IS NULL
          AND (
            (kr.meta->>'onboardingComplete') = 'true'
            OR (kr.meta->>'debtComplete') = 'true'
          )
      )
  `);
};

exports.down = async function () {
  // No-op: do not unset verification flags that may have been set manually.
};
