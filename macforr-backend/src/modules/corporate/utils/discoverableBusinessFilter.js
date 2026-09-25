const db = require('../../../config/db');

/**
 * Discoverable businesses (Networking Discover + community member pickers):
 * - real company name (not "Pending")
 * - NRI: Company Profile Media complete (PAN/owner not required)
 * - Non-NRI: Organization Documents complete
 */
function applyDiscoverableBusinessFilter(qb, { alias = 'c' } = {}) {
  const isNriExpr = `(
    COALESCE(${alias}.is_nri, false) = true
    OR (kr.meta->>'isNri') = 'true'
    OR (kr.meta->>'isSebiRegistered') = 'true'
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

module.exports = {
  applyDiscoverableBusinessFilter,
};
