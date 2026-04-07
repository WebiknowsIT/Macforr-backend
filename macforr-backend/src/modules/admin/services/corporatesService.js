const { AppError, db } = require('./shared');

async function listCorporates({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhere('u.phone', 'like', `%${search}%`);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'c.id',
      'c.company_name',
      'c.registration_number',
      'c.company_type',
      'c.kyc_status',
      'c.status',
      'c.step_completed',
      'u.id as user_id',
      'u.name as contact_name',
      'u.email',
      'u.phone',
      'c.created_at'
    )
    .orderBy('c.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items,
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getCorporateDetails(corporateId) {
  const corporate = await db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .select(
      'c.id',
      'c.company_name',
      'c.registration_number',
      'c.company_type',
      'c.address',
      'c.step_completed',
      'c.kyc_status',
      'c.status as corporate_status',
      'c.created_at',
      'c.updated_at',
      'u.id as user_id',
      'u.name as contact_name',
      'u.email',
      'u.phone',
      'u.role',
      'u.status as user_status'
    )
    .where('c.id', corporateId)
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate not found', 404);
  }

  return corporate;
}

module.exports = {
  getCorporateDetails,
  listCorporates,
};
