/**
 * Dummy loan + corporate card applications for Orders module.
 * Creates 10 loan applications + 10 card applications for a demo corporate,
 * plus required document rows for action-required orders.
 *
 * Prerequisites (run first if needed):
 *   npm run seed:loans-cards
 *   knex seed:run --specific=05_dummy_corporates_and_reels_seeder.js
 *
 * Run:
 *   npm run seed:orders
 */
const bcrypt = require('bcrypt');

const SEED_TAG = 'SEED-ORD';
const DEMO_EMAIL = process.env.ORDERS_SEED_EMAIL || 'orders.demo@dummy.local';
const DEMO_PHONE = process.env.ORDERS_SEED_PHONE || '9000000099';
const DEMO_PASSWORD = process.env.CORPORATE_SEED_PASSWORD || 'Corporate@123';
const DEMO_MPIN = '1234';

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

exports.seed = async function (knex) {
  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);
  const hashedMpin = await bcrypt.hash(DEMO_MPIN, 10);

  let user = await knex('users')
    .whereNull('deleted_at')
    .where((qb) => qb.where({ email: DEMO_EMAIL }).orWhere({ phone: DEMO_PHONE }))
    .first();

  if (!user) {
    const [inserted] = await knex('users')
      .insert({
        name: 'Orders Demo Corp',
        email: DEMO_EMAIL,
        phone: DEMO_PHONE,
        password: hashedPassword,
        mpin_hash: hashedMpin,
        mpin_set_at: knex.fn.now(),
        role: 'corporate',
        status: 'active',
        phone_isd_code: '+91',
        skip_mobile_otp: true,
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      })
      .returning(['id']);
    user = { id: inserted.id };
  } else {
    await knex('users')
      .where({ id: user.id })
      .update({
        name: 'Orders Demo Corp',
        email: DEMO_EMAIL,
        phone: DEMO_PHONE,
        password: hashedPassword,
        mpin_hash: hashedMpin,
        mpin_set_at: knex.fn.now(),
        role: 'corporate',
        status: 'active',
        updated_at: knex.fn.now(),
      });
  }

  let corporate = await knex('corporates').where({ user_id: user.id }).whereNull('deleted_at').first();

  if (!corporate) {
    const [inserted] = await knex('corporates')
      .insert({
        user_id: user.id,
        company_name: 'Orders Demo Pvt Ltd',
        registration_number: 'U99999KA2024PTCORDERS1',
        company_type: 'Private Limited',
        address: 'Bengaluru, Karnataka, India',
        status: 'active',
        kyc_status: 'approved',
        signup_step: 6,
        is_email_verified: true,
        is_phone_verified: true,
        tagline: 'Demo corporate for Orders module',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      })
      .returning(['id']);
    corporate = { id: inserted.id };
  } else {
    await knex('corporates')
      .where({ id: corporate.id })
      .update({
        company_name: 'Orders Demo Pvt Ltd',
        status: 'active',
        kyc_status: 'approved',
        signup_step: 6,
        is_email_verified: true,
        is_phone_verified: true,
        updated_at: knex.fn.now(),
      });
  }

  const loans = await knex('loans').whereNull('deleted_at').where({ status: 'active' }).orderBy('id', 'asc').limit(10);
  const cards = await knex('corporate_cards')
    .whereNull('deleted_at')
    .where({ status: 'active' })
    .orderBy('id', 'asc')
    .limit(10);

  if (loans.length < 10) {
    throw new Error(
      `[08_orders_applications_seeder] Need 10 active loans (found ${loans.length}). Run: npm run seed:loans`
    );
  }
  if (cards.length < 10) {
    throw new Error(
      `[08_orders_applications_seeder] Need 10 active cards (found ${cards.length}). Run: npm run seed:cards`
    );
  }

  // Remove previous seed applications + docs for idempotency
  const oldLoanApps = await knex('loan_applications')
    .where({ corporate_id: corporate.id })
    .where('reference_code', 'like', `${SEED_TAG}-LN-%`)
    .select('id');
  const oldCardApps = await knex('corporate_card_applications')
    .where({ corporate_id: corporate.id })
    .where('reference_code', 'like', `${SEED_TAG}-CC-%`)
    .select('id');

  const oldLoanIds = oldLoanApps.map((r) => r.id);
  const oldCardIds = oldCardApps.map((r) => r.id);

  if (oldLoanIds.length) {
    await knex('order_application_documents')
      .where({ application_type: 'loan' })
      .whereIn('application_id', oldLoanIds)
      .del();
    await knex('loan_applications').whereIn('id', oldLoanIds).del();
  }
  if (oldCardIds.length) {
    await knex('order_application_documents')
      .where({ application_type: 'corporate_card' })
      .whereIn('application_id', oldCardIds)
      .del();
    await knex('corporate_card_applications').whereIn('id', oldCardIds).del();
  }

  const loanStatuses = [
    'applied',
    'applied',
    'under_review',
    'under_review',
    'under_review',
    'approved',
    'disbursed',
    'active',
    'rejected',
    'closed',
  ];

  const cardStatuses = [
    'applied',
    'applied',
    'under_review',
    'under_review',
    'under_review',
    'assigned',
    'assigned',
    'rejected',
    'applied',
    'under_review',
  ];

  const loanInserts = [];
  for (let i = 0; i < 10; i += 1) {
    const loan = loans[i];
    const status = loanStatuses[i];
    const amount = Number(loan.max_funding || 500000) * (0.4 + i * 0.05);
    const created = daysAgo(20 - i);
    const row = {
      user_id: user.id,
      loan_id: loan.id,
      corporate_id: corporate.id,
      requested_amount: Number(amount.toFixed(2)),
      requested_tenure: loan.tenure_months || 24,
      status,
      reference_code: `${SEED_TAG}-LN-${String(i + 1).padStart(3, '0')}`,
      authorized_profile_share: true,
      meta: JSON.stringify({
        seed: true,
        source: '08_orders_applications_seeder',
        productTitle: loan.title,
      }),
      created_by: user.id,
      updated_by: user.id,
      created_at: created,
      updated_at: created,
    };

    if (['approved', 'disbursed', 'active', 'closed'].includes(status)) {
      row.approved_amount = row.requested_amount;
      row.interest_rate = loan.interest_rate;
      row.tenure_months = loan.tenure_months || 24;
      row.emi_amount = loan.emi_amount || null;
      row.approved_at = daysAgo(18 - i);
      row.approved_by = user.id;
    }
    if (['disbursed', 'active', 'closed'].includes(status)) {
      row.disbursed_at = daysAgo(15 - i);
    }
    if (status === 'rejected') {
      row.rejection_reason = 'Insufficient documents / credit profile';
    }

    loanInserts.push(row);
  }

  const cardInserts = [];
  for (let i = 0; i < 10; i += 1) {
    const card = cards[i];
    const status = cardStatuses[i];
    const created = daysAgo(18 - i);
    const row = {
      corporate_card_id: card.id,
      user_id: user.id,
      corporate_id: corporate.id,
      reference_code: `${SEED_TAG}-CC-${String(i + 1).padStart(3, '0')}`,
      status,
      authorized_profile_share: true,
      meta: JSON.stringify({
        seed: true,
        source: '08_orders_applications_seeder',
        bank: card.bank,
        issuedCard:
          status === 'assigned'
            ? {
                maskedNumber: `**** **** **** ${2000 + i}`,
                holderName: 'Orders Demo',
                expiry: '02/30',
              }
            : null,
      }),
      created_by: user.id,
      updated_by: user.id,
      created_at: created,
      updated_at: created,
    };

    if (status === 'under_review') {
      row.eligibility_note = 'Additional documents may be requested during assessment';
      row.reviewed_at = daysAgo(16 - i);
      row.reviewed_by = user.id;
    }
    if (status === 'assigned') {
      row.eligibility_note = 'Eligible. Corporate profile verified.';
      row.reviewed_at = daysAgo(16 - i);
      row.reviewed_by = user.id;
      row.assigned_at = daysAgo(14 - i);
      row.assigned_by = user.id;
    }
    if (status === 'rejected') {
      row.rejection_reason = 'Business vintage / KYC incomplete';
      row.reviewed_at = daysAgo(12 - i);
      row.reviewed_by = user.id;
    }

    cardInserts.push(row);
  }

  const insertedLoans = await knex('loan_applications').insert(loanInserts).returning(['id', 'status', 'reference_code']);
  const insertedCards = await knex('corporate_card_applications')
    .insert(cardInserts)
    .returning(['id', 'status', 'reference_code']);

  // Document requirements for action-required orders (under_review) — ~6 showcase orders
  const docSpecs = [
    { key: 'gst_certificate', label: 'GST Certificate' },
    { key: 'bank_statement_6m', label: 'Bank Statement: Last 6 Months' },
  ];

  let docsCreated = 0;
  for (const app of insertedLoans) {
    if (app.status !== 'under_review') continue;
    for (const spec of docSpecs) {
      await knex('order_application_documents').insert({
        corporate_id: corporate.id,
        application_type: 'loan',
        application_id: app.id,
        document_key: spec.key,
        document_label: spec.label,
        status: 'required',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
      docsCreated += 1;
    }
  }
  for (const app of insertedCards) {
    if (app.status !== 'under_review') continue;
    for (const spec of docSpecs) {
      await knex('order_application_documents').insert({
        corporate_id: corporate.id,
        application_type: 'corporate_card',
        application_id: app.id,
        document_key: spec.key,
        document_label: spec.label,
        status: 'required',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
      docsCreated += 1;
    }
  }

  console.log('[08_orders_applications_seeder] Demo corporate:', DEMO_EMAIL, '/ MPIN', DEMO_MPIN);
  console.log(
    `[08_orders_applications_seeder] Loan apps: ${insertedLoans.length}, Card apps: ${insertedCards.length}, Doc rows: ${docsCreated}`
  );
  console.log(
    '[08_orders_applications_seeder] Orders total:',
    insertedLoans.length + insertedCards.length,
    '(use GET /api/corporate/orders)'
  );
};
