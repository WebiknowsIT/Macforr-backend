const crypto = require('crypto');
const db = require('../../config/db');

const DEFAULT_REWARD_PERCENTAGE = 2.5;

function generateReferralCode(name) {
  const cleanedName = String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'USER';

  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${cleanedName}${randomPart}`;
}

async function buildUniqueReferralCode(trx, name) {
  let referralCode = generateReferralCode(name);

  while (true) {
    const existingUser = await trx('users')
      .where({ referral_code: referralCode })
      .first();

    if (!existingUser) {
      return referralCode;
    }

    referralCode = generateReferralCode(name);
  }
}

async function findReferrerByCode(trx, referralCode) {
  if (!referralCode) {
    return null;
  }

  return trx('users')
    .where({ referral_code: String(referralCode).trim().toUpperCase() })
    .whereNull('deleted_at')
    .first();
}

async function createReferralLink({
  trx,
  referrerUserId,
  referredUserId,
  referralCode,
  createdBy = null,
  rewardPercentage = DEFAULT_REWARD_PERCENTAGE,
  startsAt = null,
  endsAt = null,
}) {
  const insertedRows = await trx('user_referrals')
    .insert({
      referrer_user_id: referrerUserId,
      referred_user_id: referredUserId,
      referral_code: String(referralCode).trim().toUpperCase(),
      reward_percentage: rewardPercentage,
      starts_at: startsAt,
      ends_at: endsAt,
      status: 'active',
      created_by: createdBy,
      updated_by: createdBy,
    })
    .returning(['id', 'referrer_user_id', 'referred_user_id', 'reward_percentage', 'status']);

  return insertedRows[0];
}

async function processReferralEarningForTransaction({ transactionId, trx = db }) {
  const transaction = await trx('transactions')
    .where({ id: transactionId })
    .whereNull('deleted_at')
    .first();

  if (!transaction || transaction.status !== 'success') {
    return null;
  }

  const existingEarning = await trx('referral_earnings')
    .where({ transaction_id: transaction.id })
    .whereNull('deleted_at')
    .first();

  if (existingEarning) {
    return existingEarning;
  }

  const referral = await trx('user_referrals')
    .where({ referred_user_id: transaction.user_id, status: 'active' })
    .whereNull('deleted_at')
    .where((query) => {
      query.whereNull('starts_at').orWhere('starts_at', '<=', transaction.created_at);
    })
    .where((query) => {
      query.whereNull('ends_at').orWhere('ends_at', '>=', transaction.created_at);
    })
    .orderBy('id', 'desc')
    .first();

  if (!referral) {
    return null;
  }

  const transactionAmount = Number(transaction.amount || 0);

  if (transactionAmount <= 0) {
    return null;
  }

  const rewardPercentage = Number(referral.reward_percentage || DEFAULT_REWARD_PERCENTAGE);
  const rewardAmount = Number(((transactionAmount * rewardPercentage) / 100).toFixed(2));

  const insertedRows = await trx('referral_earnings')
    .insert({
      referral_id: referral.id,
      referrer_user_id: referral.referrer_user_id,
      referred_user_id: referral.referred_user_id,
      transaction_id: transaction.id,
      transaction_amount: transactionAmount,
      reward_percentage: rewardPercentage,
      reward_amount: rewardAmount,
      status: 'pending',
      eligible_at: transaction.created_at || trx.fn.now(),
    })
    .returning(['id', 'referral_id', 'transaction_id', 'reward_amount', 'status']);

  if (!referral.first_transaction_at) {
    await trx('user_referrals')
      .where({ id: referral.id })
      .update({
        first_transaction_at: transaction.created_at || trx.fn.now(),
        updated_at: trx.fn.now(),
      });
  }

  return insertedRows[0];
}

module.exports = {
  DEFAULT_REWARD_PERCENTAGE,
  buildUniqueReferralCode,
  createReferralLink,
  findReferrerByCode,
  processReferralEarningForTransaction,
};
