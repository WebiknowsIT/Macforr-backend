const db = require('../../../config/db');

/**
 * Discoverable businesses (Networking Discover + community member pickers):
 * - real company name (not "Pending")
 * - NRI: Company Profile Media complete (PAN/owner not required)
 * - Non-NRI: Organization Documents complete
 */
function applyDiscoverableBusinessFilter(qb, { alias = 'c' } = {}) {
  // A missing meta key is NULL. `false OR NULL` stays NULL in SQL, so NOT NULL
  // drops every non-NRI company even when organization documents are complete.
  const isNriExpr = `(
    COALESCE(${alias}.is_nri, false) = true
    OR COALESCE(kr.meta->>'isNri', 'false') = 'true'
    OR COALESCE(kr.meta->>'isSebiRegistered', 'false') = 'true'
  )`;

  return qb
    .andWhereRaw(`${alias}.company_name IS NOT NULL AND TRIM(${alias}.company_name) <> ''`)
    .andWhereRaw(`${alias}.company_name <> ?`, ['Pending'])
    .whereExists(function () {
      this.select(db.raw('1'))
        .from('kyc_requests as kr')
        .whereRaw(`kr.user_id = ${alias}.user_id`)
        .where('kr.user_type', 'corporate')
        .whereNull('kr.deleted_at')
        .andWhere(function () {
          this.whereRaw(
            `${isNriExpr} AND (kr.meta->>'companyProfileComplete') = 'true'`
          ).orWhereRaw(
            `NOT ${isNriExpr} AND (kr.meta->>'organizationDocumentsComplete') = 'true'`
          );
        });
    });
}

/**
 * Verified badge for Discover:
 * - admin profile flag, OR
 * - KYC approved, OR
 * - full onboarding complete (100% / debtComplete)
 */
function businessVerifiedSelectSql(alias = 'c') {
  return `(
    COALESCE(${alias}.is_profile_verified, false) = true
    OR LOWER(COALESCE(${alias}.kyc_status, '')) = 'approved'
    OR EXISTS (
      SELECT 1
      FROM kyc_requests krv
      WHERE krv.user_id = ${alias}.user_id
        AND krv.user_type = 'corporate'
        AND krv.deleted_at IS NULL
        AND (
          (krv.meta->>'onboardingComplete') = 'true'
          OR (krv.meta->>'debtComplete') = 'true'
        )
    )
  )`;
}

function isBusinessVerified(row) {
  if (!row) return false;
  if (row.is_profile_verified === true || row.is_profile_verified === 't') return true;
  if (String(row.kyc_status || '').toLowerCase() === 'approved') return true;
  if (row.verified === true || row.verified === 't' || row.verified === 1) return true;
  return false;
}

module.exports = {
  applyDiscoverableBusinessFilter,
  businessVerifiedSelectSql,
  isBusinessVerified,
};
