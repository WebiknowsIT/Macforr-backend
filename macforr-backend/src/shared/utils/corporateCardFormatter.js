const { parseJsonArray, parseJsonObject } = require('./loanFormatter');
const {
  toStoredUploadPath,
  resolvePublicUploadUrl,
} = require('../middlewares/upload.middleware');

const DEFAULT_DOCUMENTS_NOTE =
  'Additional Documents may be requested during assessment.';

function parseCurrency(value) {
  const digits = String(value || '').replace(/[^\d.]/g, '');
  return Number(digits || 0);
}

function buildFeatures(row, featureExtras = {}) {
  return {
    creditLimit: row.credit_limit || featureExtras.creditLimit || null,
    employeeCards: row.employee_cards || featureExtras.employeeCards || null,
    virtualCards: featureExtras.virtualCards || null,
    spendingControls: featureExtras.spendingControls || null,
    approvalWorkflow: featureExtras.approvalWorkflow || null,
    expenseAnalytics: featureExtras.expenseAnalytics || null,
  };
}

function buildRewardsBenefits(rewards = {}) {
  return {
    cashback: rewards.cashback || null,
    travelBenefits: rewards.travelBenefits || null,
    fuelBenefits: rewards.fuelBenefits || null,
    businessOffers: rewards.businessOffers || null,
    rewardPoints: rewards.rewardPoints || null,
  };
}

function buildChargesFees(row, charges = {}) {
  return {
    joiningFee: charges.joiningFee || row.joining_fee || null,
    annualFee: charges.annualFee || row.annual_fee || null,
    foreignTxnFee: charges.foreignTxnFee || null,
    lateFee: charges.lateFee || null,
    termsUrl: row.terms_url || charges.termsUrl || null,
  };
}

function formatCorporateCardRow(row, { summary = false } = {}) {
  const keyBenefits = parseJsonArray(row.quick_benefits);

  const card = {
    id: row.id,
    bank: row.bank,
    subtitle: row.subtitle,
    logoUrl: resolvePublicUploadUrl(row.logo_url) || null,
    cardImageUrl: resolvePublicUploadUrl(row.card_image_url) || null,
    logoText: row.logo_text || null,
    network: row.network || '',
    creditLimit: row.credit_limit,
    joiningFee: row.joining_fee,
    annualFee: row.annual_fee,
    employeeCards: row.employee_cards,
    rewards: row.rewards,
    travelBenefits: row.travel_benefits,
    loungeAccess: row.lounge_access,
    expenseControls: row.expense_controls,
    reportingDashboard: row.reporting_dashboard,
    intlBanking: row.intl_banking,
    recommended: Boolean(row.recommended),
    bestFor: parseJsonArray(row.best_for),
    keyBenefits,
    quickBenefits: keyBenefits,
  };

  if (summary) return card;

  const featureExtras = parseJsonObject(row.features) || {};
  const rewards = parseJsonObject(row.rewards_benefits) || {};
  const charges = parseJsonObject(row.charges_fees) || {};

  return {
    ...card,
    // Card details screen tabs — all dynamic from admin
    features: buildFeatures(row, featureExtras),
    rewardsBenefits: buildRewardsBenefits(rewards),
    chargesFees: buildChargesFees(row, charges),
    eligibility: parseJsonArray(row.eligibility),
    documents: parseJsonArray(row.documents),
    documentsNote: row.documents_note || DEFAULT_DOCUMENTS_NOTE,
    termsUrl: row.terms_url || charges.termsUrl || null,
    status: row.status,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatAdminCorporateCard(row, stats = {}) {
  return {
    ...formatCorporateCardRow(row),
    creditLimitAmount: row.credit_limit_amount != null ? Number(row.credit_limit_amount) : null,
    joiningFeeAmount: row.joining_fee_amount != null ? Number(row.joining_fee_amount) : null,
    annualFeeAmount: row.annual_fee_amount != null ? Number(row.annual_fee_amount) : null,
    applications: Number(stats.total || 0),
    assignedCount: Number(stats.assigned || 0),
  };
}

function normalizeCorporateCardPayload(payload, existing = null) {
  const creditLimit = payload.creditLimit ?? payload.credit_limit ?? existing?.credit_limit;
  const joiningFee = payload.joiningFee ?? payload.joining_fee ?? existing?.joining_fee;
  const annualFee = payload.annualFee ?? payload.annual_fee ?? existing?.annual_fee;

  const keyBenefits =
    payload.keyBenefits ??
    payload.key_benefits ??
    payload.quickBenefits ??
    payload.quick_benefits ??
    parseJsonArray(existing?.quick_benefits);

  const existingCharges = parseJsonObject(existing?.charges_fees) || {};
  const chargesFees = {
    ...existingCharges,
    ...(payload.chargesFees || payload.charges_fees || {}),
  };

  if (payload.termsUrl !== undefined || payload.terms_url !== undefined) {
    chargesFees.termsUrl = payload.termsUrl ?? payload.terms_url;
  }

  const rawLogoUrl = payload.logoUrl ?? payload.logo_url;
  const rawCardImageUrl = payload.cardImageUrl ?? payload.card_image_url;

  return {
    bank: payload.bank ?? existing?.bank,
    subtitle: payload.subtitle ?? existing?.subtitle,
    logo_url:
      rawLogoUrl !== undefined
        ? rawLogoUrl
          ? toStoredUploadPath(String(rawLogoUrl).trim())
          : null
        : existing?.logo_url ?? null,
    card_image_url:
      rawCardImageUrl !== undefined
        ? rawCardImageUrl
          ? toStoredUploadPath(String(rawCardImageUrl).trim())
          : null
        : existing?.card_image_url ?? null,
    logo_text: payload.logoText ?? payload.logo_text ?? existing?.logo_text ?? null,
    network: payload.network ?? existing?.network ?? null,
    credit_limit: creditLimit ?? null,
    credit_limit_amount:
      payload.creditLimitAmount ??
      payload.credit_limit_amount ??
      (creditLimit ? parseCurrency(creditLimit) : existing?.credit_limit_amount ?? null),
    joining_fee: joiningFee ?? null,
    annual_fee: annualFee ?? null,
    joining_fee_amount:
      payload.joiningFeeAmount ??
      payload.joining_fee_amount ??
      (joiningFee ? parseCurrency(joiningFee) : existing?.joining_fee_amount ?? null),
    annual_fee_amount:
      payload.annualFeeAmount ??
      payload.annual_fee_amount ??
      (annualFee ? parseCurrency(annualFee) : existing?.annual_fee_amount ?? null),
    employee_cards: payload.employeeCards ?? payload.employee_cards ?? existing?.employee_cards ?? null,
    rewards: payload.rewards ?? existing?.rewards ?? null,
    travel_benefits: payload.travelBenefits ?? payload.travel_benefits ?? existing?.travel_benefits ?? null,
    lounge_access: payload.loungeAccess ?? payload.lounge_access ?? existing?.lounge_access ?? null,
    expense_controls: payload.expenseControls ?? payload.expense_controls ?? existing?.expense_controls ?? null,
    reporting_dashboard:
      payload.reportingDashboard ?? payload.reporting_dashboard ?? existing?.reporting_dashboard ?? null,
    intl_banking: payload.intlBanking ?? payload.intl_banking ?? existing?.intl_banking ?? null,
    recommended: payload.recommended ?? existing?.recommended ?? false,
    best_for: JSON.stringify(payload.bestFor ?? payload.best_for ?? parseJsonArray(existing?.best_for)),
    quick_benefits: JSON.stringify(keyBenefits),
    features: JSON.stringify(payload.features ?? parseJsonObject(existing?.features) ?? {}),
    rewards_benefits: JSON.stringify(
      payload.rewardsBenefits ?? payload.rewards_benefits ?? parseJsonObject(existing?.rewards_benefits) ?? {}
    ),
    charges_fees: JSON.stringify(chargesFees),
    eligibility: JSON.stringify(payload.eligibility ?? parseJsonArray(existing?.eligibility)),
    documents: JSON.stringify(payload.documents ?? parseJsonArray(existing?.documents)),
    terms_url: payload.termsUrl ?? payload.terms_url ?? existing?.terms_url ?? null,
    documents_note:
      payload.documentsNote ?? payload.documents_note ?? existing?.documents_note ?? null,
    status: payload.status ?? existing?.status ?? 'active',
    display_order: payload.displayOrder ?? payload.display_order ?? existing?.display_order ?? 0,
  };
}

function mapApplicationStatusForCorporate(status) {
  const map = {
    applied: 'pending',
    under_review: 'in_review',
    assigned: 'assigned',
    rejected: 'rejected',
    cancelled: 'cancelled',
  };
  return map[status] || status;
}

function buildCardApplicationProgress(status) {
  const steps = [
    { key: 'submitted', label: 'Application Submitted' },
    { key: 'review', label: 'Eligibility Review' },
    { key: 'decision', label: 'Card Assignment' },
    { key: 'issued', label: 'Card Issued' },
  ];

  if (status === 'cancelled') {
    return steps.map((step, index) => ({
      ...step,
      status: index === 0 ? 'cancelled' : 'pending',
      isCompleted: false,
    }));
  }

  const order = { applied: 0, under_review: 1, assigned: 3, rejected: 2 };
  const current = order[status] ?? 0;

  return steps.map((step, index) => ({
    ...step,
    status:
      status === 'rejected' && step.key === 'decision'
        ? 'failed'
        : index < current
          ? 'completed'
          : index === current
            ? 'in_progress'
            : 'pending',
    isCompleted: status === 'assigned' ? index <= 3 : index < current,
  }));
}

module.exports = {
  parseCurrency,
  DEFAULT_DOCUMENTS_NOTE,
  formatCorporateCardRow,
  formatAdminCorporateCard,
  normalizeCorporateCardPayload,
  mapApplicationStatusForCorporate,
  buildCardApplicationProgress,
};
