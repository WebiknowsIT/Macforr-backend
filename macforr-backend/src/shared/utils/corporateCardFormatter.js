const { parseJsonArray, parseJsonObject } = require('./loanFormatter');

function parseCurrency(value) {
  const digits = String(value || '').replace(/[^\d.]/g, '');
  return Number(digits || 0);
}

function formatCorporateCardRow(row, { summary = false } = {}) {
  const card = {
    id: row.id,
    bank: row.bank,
    subtitle: row.subtitle,
    logoUrl: row.logo_url || null,
    cardImageUrl: row.card_image_url || null,
    logoColor: row.logo_color,
    logoText: row.logo_text,
    gradient: parseJsonArray(row.gradient),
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
    quickBenefits: parseJsonArray(row.quick_benefits),
  };

  if (summary) return card;

  return {
    ...card,
    features: parseJsonObject(row.features) || {},
    rewardsBenefits: parseJsonObject(row.rewards_benefits) || {},
    chargesFees: parseJsonObject(row.charges_fees) || {},
    eligibility: parseJsonArray(row.eligibility),
    documents: parseJsonArray(row.documents),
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

  return {
    bank: payload.bank ?? existing?.bank,
    subtitle: payload.subtitle ?? existing?.subtitle,
    logo_url: payload.logoUrl ?? payload.logo_url ?? existing?.logo_url ?? null,
    card_image_url:
      payload.cardImageUrl ?? payload.card_image_url ?? existing?.card_image_url ?? null,
    logo_color: payload.logoColor ?? payload.logo_color ?? existing?.logo_color ?? null,
    logo_text: payload.logoText ?? payload.logo_text ?? existing?.logo_text ?? null,
    gradient: JSON.stringify(payload.gradient ?? parseJsonArray(existing?.gradient)),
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
    quick_benefits: JSON.stringify(
      payload.quickBenefits ?? payload.quick_benefits ?? parseJsonArray(existing?.quick_benefits)
    ),
    features: JSON.stringify(payload.features ?? parseJsonObject(existing?.features) ?? {}),
    rewards_benefits: JSON.stringify(
      payload.rewardsBenefits ?? payload.rewards_benefits ?? parseJsonObject(existing?.rewards_benefits) ?? {}
    ),
    charges_fees: JSON.stringify(
      payload.chargesFees ?? payload.charges_fees ?? parseJsonObject(existing?.charges_fees) ?? {}
    ),
    eligibility: JSON.stringify(
      payload.eligibility ?? parseJsonArray(existing?.eligibility)
    ),
    documents: JSON.stringify(payload.documents ?? parseJsonArray(existing?.documents)),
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
  formatCorporateCardRow,
  formatAdminCorporateCard,
  normalizeCorporateCardPayload,
  mapApplicationStatusForCorporate,
  buildCardApplicationProgress,
};
