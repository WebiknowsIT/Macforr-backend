const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { SIGNUP_STEP } = require('../constants/signupSteps');
const { getTrackerForCorporate } = require('./onboarding.service');

async function loadCorporateByUserId(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Corporate user not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return { user, corporate };
}

async function buildProfileCompletion(corporate) {
  const signupCompleted = corporate.signup_step >= SIGNUP_STEP.COMPLETED;
  const kycApproved = corporate.kyc_status === 'approved';
  const tracker = await getTrackerForCorporate(corporate);
  const onboardingComplete = tracker.completedSteps >= tracker.totalSteps || Boolean(tracker.debtComplete);

  if (!signupCompleted) {
    return {
      percentage: Math.round((corporate.signup_step / SIGNUP_STEP.COMPLETED) * 100),
      completedSteps: 0,
      totalSteps: tracker.totalSteps,
      remainingSteps: tracker.totalSteps,
      currentStep: 1,
      currentStepKey: tracker.currentStepKey,
      currentStepLabel: tracker.currentStepLabel,
      signupCompleted,
      kycSubmitted: onboardingComplete,
      kycApproved,
      kycStatus: corporate.kyc_status,
      signupStep: corporate.signup_step,
      kycStep: corporate.kyc_step,
      nextAction: 'complete_signup',
    };
  }

  return {
    percentage: tracker.progressPercent,
    completedSteps: tracker.completedSteps,
    totalSteps: tracker.totalSteps,
    remainingSteps: tracker.remainingSteps,
    currentStep: tracker.currentStep,
    currentStepKey: tracker.currentStepKey,
    currentStepLabel: tracker.currentStepLabel,
    signupCompleted,
    kycSubmitted: onboardingComplete,
    kycApproved,
    kycStatus: corporate.kyc_status,
    signupStep: corporate.signup_step,
    kycStep: corporate.kyc_step,
    nextAction: onboardingComplete
      ? kycApproved
        ? 'done'
        : 'await_kyc_review'
      : 'continue_onboarding',
  };
}

async function getInvestorMetrics(corporateId) {
  const shareStats = await db('transactions as t')
    .join('unlisted_shares as us', 'us.id', 't.unlisted_share_id')
    .leftJoin('investors as i', 'i.id', 't.investor_id')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .where('us.corporate_id', corporateId)
    .where('t.type', 'buy')
    .where('t.status', 'success')
    .whereNull('t.deleted_at')
    .whereNull('us.deleted_at')
    .select(
      't.investor_id',
      db.raw("COALESCE(u.name, 'Investor') as investor_name"),
      db.raw('SUM(COALESCE(t.quantity, 0)) as total_shares'),
      db.raw('SUM(COALESCE(t.amount, 0)) as total_invested')
    )
    .groupBy('t.investor_id', 'u.name');

  const managedInvestorsResult = await db('corporate_investors')
    .where({ corporate_id: corporateId })
    .whereNull('deleted_at')
    .count('* as count')
    .first();

  const totals = shareStats.reduce(
    (acc, row) => {
      acc.totalInvestors += row.investor_id ? 1 : 0;
      acc.totalSharesIssued += Number(row.total_shares || 0);
      acc.totalInvestmentAmount += Number(row.total_invested || 0);
      return acc;
    },
    { totalInvestors: 0, totalSharesIssued: 0, totalInvestmentAmount: 0 }
  );

  const managedCount = Number(managedInvestorsResult?.count || 0);
  const totalInvestors = Math.max(totals.totalInvestors, managedCount);

  const totalShares = totals.totalSharesIssued || 0;
  const shareholdingStructure = shareStats
    .filter((row) => row.investor_id)
    .map((row) => ({
      investorId: row.investor_id,
      investorName: row.investor_name,
      shares: Number(row.total_shares || 0),
      investedAmount: Number(row.total_invested || 0),
      percentage: totalShares
        ? Number(((Number(row.total_shares || 0) / totalShares) * 100).toFixed(2))
        : 0,
    }))
    .sort((a, b) => b.shares - a.shares);

  return {
    totalInvestors,
    managedInvestors: managedCount,
    platformInvestors: totals.totalInvestors,
    totalSharesIssued: totals.totalSharesIssued,
    totalInvestmentAmount: totals.totalInvestmentAmount,
    shareholdingStructure,
  };
}

async function getLatestInvestorQueries(userId, limit = 5) {
  const tickets = await db('support_tickets as st')
    .leftJoin('users as u', 'u.id', 'st.created_by')
    .where('st.type', 'investor_corporate')
    .where(function assigneeMatch() {
      this.where('st.assigned_to', userId).orWhere('st.created_by', userId);
    })
    .whereNull('st.deleted_at')
    .select(
      'st.id',
      'st.subject',
      'st.status',
      'st.priority',
      'st.created_at',
      'u.name as investor_name',
      'u.email as investor_email'
    )
    .orderBy('st.created_at', 'desc')
    .limit(limit);

  return tickets.map((ticket) => ({
    id: ticket.id,
    subject: ticket.subject,
    status: ticket.status,
    priority: ticket.priority,
    investorName: ticket.investor_name,
    investorEmail: ticket.investor_email,
    createdAt: ticket.created_at,
  }));
}

async function getCorporateServices() {
  const services = await db('services')
    .where({ user_type: 'corporate', is_enabled: true, status: 'active' })
    .whereNull('deleted_at')
    .select('id', 'name', 'config', 'status')
    .orderBy('id', 'asc');

  if (services.length > 0) {
    return services;
  }

  return [
    { id: null, name: 'Network My Business', config: null, status: 'active' },
    { id: null, name: 'Loan', config: null, status: 'active' },
    { id: null, name: 'Credit Card', config: null, status: 'active' },
  ];
}

async function getRecentAnnouncements(limit = 3) {
  return db('announcements')
    .whereIn('target_type', ['all', 'corporate'])
    .where({ status: 'published', is_active: true })
    .whereNull('deleted_at')
    .select('id', 'title', 'message', 'published_at', 'image_url', 'cta_link')
    .orderBy('published_at', 'desc')
    .limit(limit);
}

async function getDashboard({ userId }) {
  const { user, corporate } = await loadCorporateByUserId(userId);

  const [metrics, latestQueries, services, announcements, unlistedSharesCount, company] =
    await Promise.all([
      getInvestorMetrics(corporate.id),
      getLatestInvestorQueries(userId),
      getCorporateServices(),
      getRecentAnnouncements(),
      db('unlisted_shares')
        .where({ corporate_id: corporate.id })
        .whereNull('deleted_at')
        .count('* as count')
        .first(),
      db('unlisted_companies')
        .where({ corporate_id: corporate.id })
        .whereNull('deleted_at')
        .select('id', 'name', 'symbol', 'logo_url', 'status')
        .first(),
    ]);

  return {
    profile: {
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      corporateId: corporate.id,
      companyName: corporate.company_name,
      companyStatus: corporate.status,
      ...await buildProfileCompletion(corporate),
    },
    metrics: {
      ...metrics,
      activeUnlistedShares: Number(unlistedSharesCount?.count || 0),
    },
    shareholdingStructure: metrics.shareholdingStructure,
    latestInvestorQueries: latestQueries,
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      config: service.config,
      status: service.status,
    })),
    announcements,
    company: company || null,
  };
}

module.exports = {
  getDashboard,
};
