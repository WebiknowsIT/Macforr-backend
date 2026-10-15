const { AppError, createAuditLog, db } = require('./shared');

const TXN_STATUSES = ['pending', 'processing', 'success', 'failed', 'cancelled'];
const TXN_TYPES = ['buy', 'sell', 'deposit', 'withdrawal', 'fee'];

function approvalFields(status) {
  if (status === 'pending') {
    return { approvalStatus: 'pending_approval', approvalLabel: 'Pending approval' };
  }
  if (status === 'success') {
    return { approvalStatus: 'approved', approvalLabel: 'Approved' };
  }
  if (status === 'failed') {
    return { approvalStatus: 'rejected', approvalLabel: 'Rejected' };
  }
  if (status === 'cancelled') {
    return { approvalStatus: 'cancelled', approvalLabel: 'Cancelled' };
  }
  return { approvalStatus: status || null, approvalLabel: status || null };
}

async function listTransactions({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const type = String(query.type || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('transactions as t')
    .leftJoin('investors as i', 'i.id', 't.investor_id')
    .leftJoin('users as u', 'u.id', 't.user_id')
    .leftJoin('unlisted_shares as a', 'a.id', 't.unlisted_share_id')
    .whereNull('t.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(a.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(t.reference_no) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!TXN_STATUSES.includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('t.status', status);
  }

  if (type) {
    if (!TXN_TYPES.includes(type)) {
      throw new AppError('Invalid type filter', 400);
    }
    baseQuery = baseQuery.andWhere('t.type', type);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      't.id',
      't.user_id',
      't.investor_id',
      't.unlisted_share_id',
      't.amount',
      't.price',
      't.quantity',
      't.type',
      't.direction',
      't.status',
      't.reference_no',
      't.remarks',
      't.created_at',
      'u.name as investor_name',
      'u.email as investor_email',
      'a.name as unlisted_share_name'
    )
    .orderBy('t.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    statuses: TXN_STATUSES,
    types: TXN_TYPES,
    items: rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      investorId: row.investor_id,
      unlistedShareId: row.unlisted_share_id,
      investorName: row.investor_name,
      investorEmail: row.investor_email,
      unlistedShareName: row.unlisted_share_name,
      amount: Number(row.amount || 0),
      price: row.price != null ? Number(row.price) : null,
      quantity: row.quantity != null ? Number(row.quantity) : null,
      type: row.type,
      direction: row.direction,
      status: row.status,
      ...approvalFields(row.status),
      referenceNo: row.reference_no,
      remarks: row.remarks,
      createdAt: row.created_at,
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getTransactionById(transactionId) {
  const row = await db('transactions as t')
    .leftJoin('users as u', 'u.id', 't.user_id')
    .leftJoin('unlisted_shares as a', 'a.id', 't.unlisted_share_id')
    .leftJoin('unlisted_companies as c', 'c.id', 'a.unlisted_company_id')
    .select(
      't.id',
      't.user_id',
      't.investor_id',
      't.unlisted_share_id',
      't.amount',
      't.price',
      't.quantity',
      't.type',
      't.direction',
      't.status',
      't.reference_no',
      't.external_txn_id',
      't.external_response',
      't.remarks',
      't.created_at',
      't.updated_at',
      'u.name as investor_name',
      'u.email as investor_email',
      'u.phone as investor_phone',
      'a.name as unlisted_share_name',
      'c.name as company_name'
    )
    .where('t.id', transactionId)
    .whereNull('t.deleted_at')
    .first();

  if (!row) {
    throw new AppError('Transaction not found', 404);
  }

  return {
    id: row.id,
    userId: row.user_id,
    investorId: row.investor_id,
    unlistedShareId: row.unlisted_share_id,
    investorName: row.investor_name,
    investorEmail: row.investor_email,
    investorPhone: row.investor_phone,
    unlistedShareName: row.unlisted_share_name,
    companyName: row.company_name,
    amount: Number(row.amount || 0),
    price: row.price != null ? Number(row.price) : null,
    quantity: row.quantity != null ? Number(row.quantity) : null,
    type: row.type,
    direction: row.direction,
    status: row.status,
    ...approvalFields(row.status),
    referenceNo: row.reference_no,
    externalTxnId: row.external_txn_id,
    externalResponse: row.external_response,
    remarks: row.remarks,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function reviewPurchase({ transactionId, decision, remarks, actor, context }) {
  const existing = await db('transactions')
    .where({ id: transactionId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Transaction not found', 404);
  }

  if (existing.type !== 'buy' || !existing.unlisted_share_id) {
    throw new AppError('Only an unlisted share purchase request can be reviewed', 400);
  }

  if (existing.status !== 'pending') {
    throw new AppError('Only a pending purchase request can be approved or rejected', 400);
  }

  const status = decision === 'approve' ? 'success' : 'failed';
  const updates = {
    status,
    updated_at: db.fn.now(),
    updated_by: actor?.id || null,
  };

  if (remarks !== undefined) {
    updates.remarks = remarks ? String(remarks).trim() : null;
  }

  await db('transactions').where({ id: transactionId }).update(updates);

  if (decision === 'approve') {
    try {
      const investorNotifications = require('../../investor/services/notifications.service');
      await investorNotifications.notifyUnlistedPurchaseApproved({
        ...existing,
        status,
      });
    } catch (error) {
      console.error('Purchase approval notification failed:', error.message);
    }
  }

  await createAuditLog({
    userId: actor?.id || null,
    userRole: actor?.role || 'admin',
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: transactionId,
    referenceType: 'transaction',
    meta: {
      stage: decision === 'approve' ? 'unlisted_purchase_approved' : 'unlisted_purchase_rejected',
      previousStatus: existing.status,
      status,
    },
    ipAddress: context?.ipAddress || null,
    userAgent: context?.userAgent || null,
  });

  return getTransactionById(transactionId);
}

module.exports = {
  getTransactionById,
  listTransactions,
  reviewPurchase,
};
