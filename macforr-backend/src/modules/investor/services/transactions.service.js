const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { getUnlistedShareDetails } = require('../../admin/services/unlistedSharesService');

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

function buildReferenceNo() {
  const ts = Date.now().toString().slice(-8);
  const rnd = Math.floor(Math.random() * 9000 + 1000);
  return `TXN-${ts}-${rnd}`;
}

async function getInvestorProfile(userId) {
  const investor = await db('investors')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  return investor;
}

function mapShareTransaction(row) {
  return {
    id: row.id,
    source: 'unlisted_share',
    unlistedShareId: row.unlisted_share_id,
    unlistedShareName: row.unlisted_share_name,
    amount: Number(row.amount || 0),
    price: row.price != null ? Number(row.price) : null,
    quantity: row.quantity != null ? Number(row.quantity) : null,
    goldAmount: null,
    safegoldTxId: null,
    type: row.type,
    direction: row.direction,
    status: row.status,
    ...approvalFields(row.status),
    referenceNo: row.reference_no,
    remarks: row.remarks,
    createdAt: row.created_at,
  };
}

function mapGoldTransaction(row) {
  const isSell = row.type === 'sell';
  return {
    id: row.id,
    source: 'gold',
    unlistedShareId: null,
    unlistedShareName: 'Digital gold',
    amount: Number(row.price || 0),
    price: null,
    quantity: null,
    goldAmount: row.gold_amount != null ? Number(row.gold_amount) : null,
    safegoldTxId: row.safegold_tx_id != null ? Number(row.safegold_tx_id) : null,
    type: row.type,
    direction: isSell ? 'credit' : 'debit',
    status: row.status,
    ...approvalFields(row.status),
    referenceNo: null,
    remarks: null,
    createdAt: row.created_at,
  };
}

function sortNewest(left, right) {
  const leftTime = new Date(left.createdAt || 0).getTime();
  const rightTime = new Date(right.createdAt || 0).getTime();
  if (rightTime !== leftTime) return rightTime - leftTime;
  return Number(right.id) - Number(left.id);
}

async function listInvestorTransactions({ userId, query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const status = String(query.status || '').trim();
  const offset = (page - 1) * limit;

  let shareQuery = db('transactions as t')
    .leftJoin('unlisted_shares as a', 'a.id', 't.unlisted_share_id')
    .where('t.user_id', userId)
    .whereNull('t.deleted_at');

  let goldQuery = db('investor_gold_transactions')
    .where({ user_id: userId })
    .whereNull('deleted_at');

  if (status) {
    shareQuery = shareQuery.andWhere('t.status', status);
    goldQuery = goldQuery.andWhere('status', status);
  }

  const [shareRows, goldRows] = await Promise.all([
    shareQuery.select(
      't.id',
      't.unlisted_share_id',
      'a.name as unlisted_share_name',
      't.amount',
      't.price',
      't.quantity',
      't.type',
      't.direction',
      't.status',
      't.reference_no',
      't.remarks',
      't.created_at'
    ),
    goldQuery.select(
      'id',
      'type',
      'safegold_tx_id',
      'gold_amount',
      'price',
      'status',
      'created_at'
    ),
  ]);

  const items = [
    ...shareRows.map(mapShareTransaction),
    ...goldRows.map(mapGoldTransaction),
  ].sort(sortNewest);

  return {
    items: items.slice(offset, offset + limit),
    pagination: {
      page,
      limit,
      total: items.length,
    },
  };
}

async function getInvestorTransactionById({ userId, transactionId }) {
  const row = await db('transactions as t')
    .leftJoin('unlisted_shares as a', 'a.id', 't.unlisted_share_id')
    .leftJoin('unlisted_companies as c', 'c.id', 'a.unlisted_company_id')
    .select(
      't.id',
      't.user_id',
      't.investor_id',
      't.unlisted_share_id',
      'a.name as unlisted_share_name',
      'c.name as company_name',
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
      't.updated_at'
    )
    .where('t.id', transactionId)
    .where('t.user_id', userId)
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

async function initiateTransaction({ userId, payload }) {
  const unlistedShareId = Number(payload.unlistedShareId);
  const quantity = Number(payload.quantity);

  if (!unlistedShareId || !quantity || quantity <= 0) {
    throw new AppError('unlistedShareId and valid quantity are required', 400);
  }

  const [investor, unlistedShare] = await Promise.all([
    getInvestorProfile(userId),
    getUnlistedShareDetails(unlistedShareId),
  ]);

  if (unlistedShare.status !== 'active') {
    throw new AppError('Unlisted share is not available for transactions', 400);
  }

  if (quantity < unlistedShare.minPurchaseQty) {
    throw new AppError(
      `Minimum purchase quantity is ${unlistedShare.minPurchaseQty}`,
      400
    );
  }

  const tiers = (unlistedShare.pricingTiers || [])
    .filter((tier) => tier.isActive !== false)
    .sort((a, b) => b.minQty - a.minQty);

  let appliedTier = null;
  let ratePerShare = unlistedShare.price;

  for (const tier of tiers) {
    const matchesMin = quantity >= tier.minQty;
    const matchesMax = tier.maxQty == null || quantity <= tier.maxQty;
    if (matchesMin && matchesMax) {
      appliedTier = tier;
      ratePerShare = tier.ratePerShare;
      break;
    }
  }

  const amount = Number((quantity * ratePerShare).toFixed(2));
  const referenceNo = buildReferenceNo();

  const [txn] = await db('transactions')
    .insert({
      user_id: userId,
      investor_id: investor.id,
      unlisted_share_id: unlistedShareId,
      amount,
      price: ratePerShare,
      quantity,
      type: 'buy',
      direction: 'debit',
      status: 'pending',
      reference_no: referenceNo,
      remarks: payload.remarks ? String(payload.remarks).trim() : null,
      created_by: userId,
      updated_by: userId,
    })
    .returning(['id']);

  const transaction = await getInvestorTransactionById({
    userId,
    transactionId: txn.id,
  });

  return {
    transaction,
    quote: {
      quantity,
      ratePerShare,
      amount,
      settlementDate: unlistedShare.settlementDate,
      appliedTier,
    },
    nextStep: {
      type: 'admin_approval',
      status: 'pending',
      approvalStatus: 'pending_approval',
      approvalLabel: 'Pending approval',
      message: 'Purchase request submitted. It will appear in your portfolio after admin approval.',
    },
  };
}

async function updateInvestorTransactionStatus({
  userId,
  transactionId,
  payload,
}) {
  const status = String(payload.status || '').trim();

  if (status !== 'cancelled') {
    throw new AppError('Only cancellation is allowed. Purchase approval is done by admin.', 400);
  }

  const existing = await getInvestorTransactionById({ userId, transactionId });

  if (existing.status !== 'pending') {
    throw new AppError('Only a pending purchase request can be cancelled', 400);
  }

  const updates = {
    status: 'cancelled',
    updated_at: db.fn.now(),
    updated_by: userId,
  };

  if (payload.externalTxnId !== undefined) {
    updates.external_txn_id = payload.externalTxnId
      ? String(payload.externalTxnId).trim()
      : null;
  }

  if (payload.externalResponse !== undefined) {
    updates.external_response = payload.externalResponse || null;
  }

  if (payload.remarks !== undefined) {
    updates.remarks = payload.remarks ? String(payload.remarks).trim() : null;
  }

  await db('transactions').where({ id: transactionId, user_id: userId }).update(updates);

  return getInvestorTransactionById({ userId, transactionId });
}

module.exports = {
  getInvestorTransactionById,
  initiateTransaction,
  listInvestorTransactions,
  updateInvestorTransactionStatus,
};
