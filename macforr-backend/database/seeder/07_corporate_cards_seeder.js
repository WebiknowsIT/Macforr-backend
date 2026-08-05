/**
 * Dummy corporate card products for the card catalog.
 * Safe to re-run on live: inserts missing cards and refreshes detail fields for known seed cards.
 *
 * Run alone:
 *   npm run seed:cards
 */
const corporateCards = require('../../src/modules/corporate/data/corporateCards.mock');
const { parseCurrency } = require('../../src/shared/utils/corporateCardFormatter');

function toRow(card, index, knex) {
  const keyBenefits = card.keyBenefits || card.quickBenefits || [];

  return {
    bank: card.bank,
    subtitle: card.subtitle,
    logo_url: card.logoUrl || null,
    card_image_url: card.cardImageUrl || null,
    logo_text: card.logoText,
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
    best_for: JSON.stringify(card.bestFor || []),
    quick_benefits: JSON.stringify(keyBenefits),
    features: JSON.stringify(card.features || {}),
    rewards_benefits: JSON.stringify(card.rewardsBenefits || {}),
    charges_fees: JSON.stringify(card.chargesFees || {}),
    eligibility: JSON.stringify(card.eligibility || []),
    documents: JSON.stringify(card.documents || []),
    terms_url: card.termsUrl || null,
    documents_note: card.documentsNote || null,
    status: 'active',
    display_order: index + 1,
    updated_at: knex.fn.now(),
  };
}

exports.seed = async function (knex) {
  let inserted = 0;
  let updated = 0;

  for (let index = 0; index < corporateCards.length; index += 1) {
    const card = corporateCards[index];
    const row = toRow(card, index, knex);

    const existing = await knex('corporate_cards')
      .where({ bank: card.bank, subtitle: card.subtitle })
      .whereNull('deleted_at')
      .first();

    if (existing) {
      await knex('corporate_cards').where({ id: existing.id }).update(row);
      updated += 1;
    } else {
      await knex('corporate_cards').insert({
        ...row,
        created_at: knex.fn.now(),
      });
      inserted += 1;
    }
  }

  console.log(
    `[07_corporate_cards_seeder] Inserted ${inserted}, updated ${updated} corporate card(s)`
  );
};
