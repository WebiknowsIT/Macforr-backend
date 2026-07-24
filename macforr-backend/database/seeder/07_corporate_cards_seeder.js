const corporateCards = require('../../src/modules/corporate/data/corporateCards.mock');
const { parseCurrency } = require('../../src/shared/utils/corporateCardFormatter');

exports.seed = async function (knex) {
  const existing = await knex('corporate_cards').whereNull('deleted_at').first();
  if (existing) return;

  const rows = corporateCards.map((card, index) => ({
    bank: card.bank,
    subtitle: card.subtitle,
    logo_color: card.logoColor,
    logo_text: card.logoText,
    gradient: JSON.stringify(card.gradient),
    network: card.network || null,
    credit_limit: card.creditLimit,
    credit_limit_amount: parseCurrency(card.creditLimit),
    joining_fee: card.joiningFee,
    annual_fee: card.annualFee,
    joining_fee_amount: parseCurrency(card.joiningFee),
    annual_fee_amount: parseCurrency(card.annualFee),
    employee_cards: card.employeeCards,
    rewards: card.rewards,
    travel_benefits: card.travelBenefits,
    lounge_access: card.loungeAccess,
    expense_controls: card.expenseControls,
    reporting_dashboard: card.reportingDashboard,
    intl_banking: card.intlBanking,
    recommended: card.recommended,
    best_for: JSON.stringify(card.bestFor),
    quick_benefits: JSON.stringify(card.quickBenefits),
    features: JSON.stringify(card.features),
    rewards_benefits: JSON.stringify(card.rewardsBenefits),
    charges_fees: JSON.stringify(card.chargesFees),
    eligibility: JSON.stringify(card.eligibility),
    documents: JSON.stringify(card.documents),
    status: 'active',
    display_order: index + 1,
    created_at: knex.fn.now(),
    updated_at: knex.fn.now(),
  }));

  await knex('corporate_cards').insert(rows);
};
