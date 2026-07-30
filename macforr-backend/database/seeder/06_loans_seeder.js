/**
 * Dummy loan products for corporate loan catalog.
 * Safe to re-run on live: inserts only titles that do not already exist.
 *
 * Run alone:
 *   npm run seed:loans
 */
exports.seed = async function (knex) {
  const products = [
    {
      title: 'Bajaj Finance Business Loan',
      company_name: 'Bajaj Finance',
      category: 'Secured Loans',
      loan_type: 'Bank Loan',
      max_funding: 2500000,
      principal_amount: 2500000,
      funding_text: '₹25 Lakhs',
      interest_rate: 11.5,
      tenure_months: 36,
      emi_amount: calculateEmi(2500000, 11.5, 36),
      processing_time: '24 Hours',
      tags: JSON.stringify(['Working Capital', 'Inventory', 'Expansion']),
      flexibility: 82,
      approval_score: 88,
      badge: 'Best Match ✨',
      description: 'Flexible secured business loan for working capital and inventory needs.',
      min_cibil: 700,
      status: 'active',
      display_order: 1,
      is_featured: true,
      charges: JSON.stringify({
        processingFee: 'Up to 2%',
        foreclosureCharges: '4% after 12 months',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify([
        'PAN Verified',
        'Active Business Account',
        'Valid Company Profile',
        'Required Business Vintage',
      ]),
      loan_process: JSON.stringify([
        'Complete your profile',
        'KYC & Bank A/C Verification',
        'Agreement Signing',
        'Address Verification & Disbursal',
      ]),
      industries: JSON.stringify(['MSME Finance', 'Business Lending']),
    },
    {
      title: 'L&T Finance Secured Loan',
      company_name: 'L&T Finance',
      category: 'Secured Loans',
      loan_type: 'NBFC',
      max_funding: 400000,
      principal_amount: 400000,
      funding_text: '₹4 Lakhs',
      interest_rate: 10.4,
      tenure_months: 48,
      emi_amount: 12999,
      processing_time: '48 Hours',
      flexibility: 75,
      approval_score: 90,
      description: 'Secured loan with competitive ROI and faster processing.',
      min_cibil: 680,
      status: 'active',
      display_order: 2,
      is_featured: true,
      charges: JSON.stringify({
        processingFee: 'Up to 2.5%',
        foreclosureCharges: 'As per lender policy',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify([
        'PAN Verified',
        'Active Business Account',
        'Valid Company Profile',
      ]),
      loan_process: JSON.stringify([
        'Application Submitted',
        'Documents Verified',
        'Credit Assessment',
        'Approval / Decision',
        'Disbursal',
      ]),
      industries: JSON.stringify(['NBFC', 'Secured Lending']),
    },
    {
      title: 'Money View Unsecured Loan',
      company_name: 'Money View',
      category: 'Unsecured Loans',
      loan_type: 'NBFC',
      max_funding: 200000,
      principal_amount: 200000,
      funding_text: '₹2 Lakhs',
      interest_rate: 18,
      tenure_months: 24,
      emi_amount: 18900,
      processing_time: '48 Hours',
      approval_score: 35,
      description: 'Quick unsecured loan for short-term business needs.',
      min_cibil: 650,
      status: 'active',
      display_order: 3,
      charges: JSON.stringify({
        processingFee: 'Up to 3%',
        foreclosureCharges: 'As per lender policy',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify(['PAN Verified', 'Active Business Account']),
      loan_process: JSON.stringify([
        'Complete your profile',
        'KYC & Bank A/C Verification',
        'Agreement Signing',
        'Disbursal',
      ]),
      industries: JSON.stringify(['Unsecured Lending']),
    },
    {
      title: 'HDFC Bank Business Account Loan',
      company_name: 'HDFC Bank',
      category: 'Unsecured Loans',
      loan_type: 'Bank Loan',
      max_funding: 150000,
      principal_amount: 150000,
      funding_text: 'Business Current Account',
      interest_rate: 10.5,
      tenure_months: 36,
      processing_time: '3-5 Days',
      approval_score: 90,
      description: 'Business current account linked unsecured lending program.',
      min_cibil: 720,
      status: 'active',
      display_order: 4,
      charges: JSON.stringify({
        processingFee: 'Up to 1.5%',
        foreclosureCharges: 'As per lender policy',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify([
        'PAN Verified',
        'Active Business Account',
        'Valid Company Profile',
      ]),
      loan_process: JSON.stringify([
        'Complete your profile',
        'KYC & Bank A/C Verification',
        'Agreement Signing',
        'Address Verification & Disbursal',
      ]),
      industries: JSON.stringify(['Banking']),
    },
    {
      title: 'ICICI Bank Secured Loan',
      company_name: 'ICICI Bank',
      category: 'Secured Loans',
      loan_type: 'Bank Loan',
      max_funding: 500000,
      principal_amount: 500000,
      funding_text: '₹5 Lakhs',
      interest_rate: 11,
      tenure_months: 60,
      processing_time: '24 Hours',
      tags: JSON.stringify(['Machinery', 'Expansion']),
      flexibility: 95,
      approval_score: 85,
      description: 'Secured loan for machinery purchase and business expansion.',
      min_cibil: 700,
      status: 'active',
      display_order: 5,
      is_featured: true,
      charges: JSON.stringify({
        processingFee: 'Up to 2%',
        foreclosureCharges: 'As per lender policy',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify([
        'PAN Verified',
        'Active Business Account',
        'Valid Company Profile',
        'Required Business Vintage',
      ]),
      loan_process: JSON.stringify([
        'Complete your profile',
        'KYC & Bank A/C Verification',
        'Agreement Signing',
        'Address Verification & Disbursal',
      ]),
      industries: JSON.stringify(['Banking', 'Secured Lending']),
    },
    {
      title: 'Axis Bank Unsecured Loan',
      company_name: 'Axis Bank',
      category: 'Unsecured Loans',
      loan_type: 'Bank Loan',
      max_funding: 1000000,
      principal_amount: 1000000,
      funding_text: '₹10 Lakhs',
      interest_rate: 11.2,
      tenure_months: 36,
      emi_amount: 9800,
      processing_time: '24 Hours',
      approval_score: 72,
      description: 'Unsecured business loan with flexible tenure options.',
      min_cibil: 690,
      status: 'active',
      display_order: 6,
      charges: JSON.stringify({
        processingFee: 'Up to 2%',
        foreclosureCharges: 'As per lender policy',
        documentationCharges: 'Nil',
      }),
      documents_required: JSON.stringify([
        'PAN Verified',
        'Active Business Account',
        'Valid Company Profile',
      ]),
      loan_process: JSON.stringify([
        'Complete your profile',
        'KYC & Bank A/C Verification',
        'Agreement Signing',
        'Disbursal',
      ]),
      industries: JSON.stringify(['Banking']),
    },
  ];

  const titles = products.map((p) => p.title);
  const existing = await knex('loans')
    .whereIn('title', titles)
    .whereNull('deleted_at')
    .select('title');

  const existingTitles = new Set(existing.map((row) => row.title));
  const toInsert = products
    .filter((product) => !existingTitles.has(product.title))
    .map((product) => ({
      ...product,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    }));

  if (!toInsert.length) {
    console.log('[06_loans_seeder] All dummy loan products already exist — skipped');
    return;
  }

  await knex('loans').insert(toInsert);
  console.log(`[06_loans_seeder] Inserted ${toInsert.length} loan product(s)`);
};

function calculateEmi(principal, annualRate, tenureMonths) {
  const monthlyRate = annualRate / 12 / 100;
  const factor = (1 + monthlyRate) ** tenureMonths;
  return Number(((principal * monthlyRate * factor) / (factor - 1)).toFixed(2));
}
