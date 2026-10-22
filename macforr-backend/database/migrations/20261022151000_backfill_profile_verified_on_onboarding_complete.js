/**
 * Mark corporates that already finished the current onboarding as profile-verified:
 * non-NRI after Organization Documents, NRI after Company Profile Media.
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
            (kr.meta->>'organizationDocumentsComplete') = 'true'
            OR (
              (COALESCE(c.is_nri, false) = true OR COALESCE(kr.meta->>'isNri', 'false') = 'true')
              AND (kr.meta->>'companyProfileComplete') = 'true'
            )
          )
      )
  `);
};

exports.down = async function () {
  // No-op: do not unset verification flags that may have been set manually.
};
