const SECTORS = [
  {
    name: 'Exchange',
    slug: 'exchange',
    description: 'Stock exchanges and market infrastructure companies.',
    display_order: 1,
  },
  {
    name: 'Quick Commerce',
    slug: 'quick-commerce',
    description: 'Quick commerce and instant delivery platforms.',
    display_order: 2,
  },
  {
    name: 'Hotel',
    slug: 'hotel',
    description: 'Hospitality and hotel chains.',
    display_order: 3,
  },
  {
    name: 'Fintech',
    slug: 'fintech',
    description: 'Financial technology and payments companies.',
    display_order: 4,
  },
  {
    name: 'Technology',
    slug: 'technology',
    description: 'Technology and software companies.',
    display_order: 5,
  },
];

const COMPANIES = [
  {
    sectorSlug: 'exchange',
    name: 'National Stock Exchange Ltd',
    legal_name: 'National Stock Exchange of India Limited',
    symbol: 'NSE',
    logo_url: 'https://placehold.co/80x80/1e293b/ffffff?text=NSE',
    about:
      'The National Stock Exchange of India (NSE) is the leading stock exchange of India, located in Mumbai. It is the world\'s largest derivatives exchange by number of contracts traded.',
    strengths: [
      'Market leader in cash and derivatives trading',
      'Strong technology platform and brand trust',
      'Diversified revenue from listings and market data',
    ],
    weaknesses: [
      'Regulatory dependency and compliance overhead',
      'Competition from BSE and new market entrants',
    ],
    display_order: 1,
    fundamentals: {
      exchange: 'NSE',
      market_cap: '193501 Cr',
      pe_ratio: 81,
      pb_ratio: 25.72,
      roe: 32.54,
      dividend_yield: 1.5,
      face_value: 1,
      eps: 45.34,
    },
    board_members: [
      { name: 'Ashishkumar Chauhan', designation: 'Managing Director & CEO', sort_order: 0 },
      { name: 'Ravi Varanasi', designation: 'Chief Technology Officer', sort_order: 1 },
    ],
    documents: [
      {
        category: 'Annual Reports',
        label: 'FY 2023',
        file_url: 'https://www.example.com/nse/annual-report-fy2023.pdf',
        sort_order: 0,
      },
      {
        category: 'Annual Reports',
        label: 'FY 2022',
        file_url: 'https://www.example.com/nse/annual-report-fy2022.pdf',
        sort_order: 1,
      },
    ],
  },
  {
    sectorSlug: 'quick-commerce',
    name: 'Zepto',
    legal_name: 'Kiranakart Technologies Private Limited',
    symbol: 'ZEPTO',
    logo_url: 'https://placehold.co/80x80/7c3aed/ffffff?text=Z',
    about:
      'Zepto is an Indian quick-commerce company headquartered in Mumbai. It delivers groceries and essentials in under 10 minutes through a network of dark stores.',
    strengths: [
      'Rapid delivery model with strong urban penetration',
      'High repeat customer engagement',
      'Aggressive funding and expansion capability',
    ],
    weaknesses: [
      'High cash burn and path to profitability pressure',
      'Intense competition from Blinkit and Swiggy Instamart',
    ],
    display_order: 1,
    fundamentals: {
      exchange: 'Unlisted',
      market_cap: '45000 Cr',
      pe_ratio: null,
      pb_ratio: 12.5,
      roe: 8.2,
      dividend_yield: 0,
      face_value: 10,
      eps: null,
    },
    board_members: [
      { name: 'Aadit Palicha', designation: 'Co-founder & CEO', sort_order: 0 },
      { name: 'Kaivalya Vohra', designation: 'Co-founder', sort_order: 1 },
    ],
    documents: [
      {
        category: 'Annual Reports',
        label: 'FY 2023',
        file_url: 'https://www.example.com/zepto/annual-report-fy2023.pdf',
        sort_order: 0,
      },
    ],
  },
  {
    sectorSlug: 'quick-commerce',
    name: 'Blinkit (Zomato)',
    legal_name: 'Blink Commerce Private Limited',
    symbol: 'BLINKIT',
    logo_url: 'https://placehold.co/80x80/f59e0b/ffffff?text=B',
    about:
      'Blinkit is an Indian instant delivery service for groceries and daily essentials, formerly known as Grofers. It operates as a subsidiary of Eternal Limited (Zomato).',
    strengths: [
      'Backed by Zomato ecosystem and brand recall',
      'Wide dark-store footprint in metro cities',
    ],
    weaknesses: [
      'Unit economics under scrutiny',
      'Operational complexity at scale',
    ],
    display_order: 2,
    fundamentals: {
      exchange: 'Unlisted',
      market_cap: '32000 Cr',
      pe_ratio: null,
      pb_ratio: 10.2,
      roe: 5.1,
      dividend_yield: 0,
      face_value: 10,
      eps: null,
    },
    board_members: [
      { name: 'Albinder Dhindsa', designation: 'Co-founder', sort_order: 0 },
    ],
    documents: [],
  },
  {
    sectorSlug: 'hotel',
    name: 'OYO',
    legal_name: 'Oravel Stays Limited',
    symbol: 'OYO',
    logo_url: 'https://placehold.co/80x80/ef4444/ffffff?text=OYO',
    about:
      'OYO is a global hospitality technology company that partners with hotels and homes to offer standardized stays. Founded in India, it operates across multiple countries.',
    strengths: [
      'Large partner network of budget hotels',
      'Technology-led inventory and pricing platform',
      'Strong brand recognition in budget segment',
    ],
    weaknesses: [
      'Historical profitability challenges',
      'Partner relationship and quality consistency risks',
    ],
    display_order: 1,
    fundamentals: {
      exchange: 'Unlisted',
      market_cap: '16000 Cr',
      pe_ratio: null,
      pb_ratio: 8.4,
      roe: 4.5,
      dividend_yield: 0,
      face_value: 10,
      eps: null,
    },
    board_members: [
      { name: 'Ritesh Agarwal', designation: 'Founder & CEO', sort_order: 0 },
      { name: 'Gaurav Gulati', designation: 'Chief Financial Officer', sort_order: 1 },
    ],
    documents: [
      {
        category: 'Annual Reports',
        label: 'FY 2023',
        file_url: 'https://www.example.com/oyo/annual-report-fy2023.pdf',
        sort_order: 0,
      },
    ],
  },
  {
    sectorSlug: 'fintech',
    name: 'PhonePe',
    legal_name: 'PhonePe Private Limited',
    symbol: 'PHONEPE',
    logo_url: 'https://placehold.co/80x80/5b21b6/ffffff?text=PP',
    about:
      'PhonePe is an Indian digital payments and financial services company. It offers UPI payments, insurance, mutual funds, and lending products to consumers and merchants.',
    strengths: [
      'Dominant UPI market share in India',
      'Diversified financial services stack',
    ],
    weaknesses: [
      'Regulatory changes in payments ecosystem',
      'Competition from Google Pay and Paytm',
    ],
    display_order: 1,
    fundamentals: {
      exchange: 'Unlisted',
      market_cap: '120000 Cr',
      pe_ratio: null,
      pb_ratio: 18.0,
      roe: 12.0,
      dividend_yield: 0,
      face_value: 10,
      eps: null,
    },
    board_members: [
      { name: 'Sameer Nigam', designation: 'Founder & CEO', sort_order: 0 },
    ],
    documents: [],
  },
  {
    sectorSlug: 'technology',
    name: 'BYJU\'S',
    legal_name: 'Think and Learn Private Limited',
    symbol: 'BYJUS',
    logo_url: 'https://placehold.co/80x80/0ea5e9/ffffff?text=BY',
    about:
      'BYJU\'S is an Indian multinational educational technology company that offers online learning programs for students from K-12 to competitive exam preparation.',
    strengths: [
      'Large content library and brand awareness',
      'Pan-India distribution through sales and digital',
    ],
    weaknesses: [
      'Debt and liquidity concerns reported in media',
      'High customer acquisition costs',
    ],
    display_order: 1,
    fundamentals: {
      exchange: 'Unlisted',
      market_cap: '22000 Cr',
      pe_ratio: null,
      pb_ratio: 6.5,
      roe: 2.1,
      dividend_yield: 0,
      face_value: 10,
      eps: null,
    },
    board_members: [
      { name: 'Byju Raveendran', designation: 'Founder & CEO', sort_order: 0 },
    ],
    documents: [
      {
        category: 'Annual Reports',
        label: 'FY 2022',
        file_url: 'https://www.example.com/byjus/annual-report-fy2022.pdf',
        sort_order: 0,
      },
    ],
  },
];

async function getSeedActorId(knex) {
  const admin = await knex('users')
    .whereIn('role', ['superadmin', 'admin'])
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .first();

  return admin?.id ?? null;
}

async function upsertSector(knex, sector, actorId) {
  const existing = await knex('sectors').where({ slug: sector.slug }).first();

  if (existing) {
    await knex('sectors')
      .where({ id: existing.id })
      .update({
        name: sector.name,
        description: sector.description,
        display_order: sector.display_order,
        status: 'active',
        deleted_at: null,
        updated_by: actorId,
        updated_at: knex.fn.now(),
      });

    return existing.id;
  }

  const [inserted] = await knex('sectors')
    .insert({
      name: sector.name,
      slug: sector.slug,
      description: sector.description,
      display_order: sector.display_order,
      status: 'active',
      created_by: actorId,
      updated_by: actorId,
    })
    .returning(['id']);

  return inserted.id;
}

async function upsertCompany(knex, company, sectorId, actorId) {
  const existing = await knex('unlisted_companies')
    .where({ name: company.name, sector_id: sectorId })
    .first();

  let companyId;

  const row = {
    sector_id: sectorId,
    name: company.name,
    legal_name: company.legal_name,
    symbol: company.symbol,
    logo_url: company.logo_url,
    about: company.about,
    strengths: JSON.stringify(company.strengths),
    weaknesses: JSON.stringify(company.weaknesses),
    source: 'system',
    status: 'active',
    display_order: company.display_order,
    updated_by: actorId,
    updated_at: knex.fn.now(),
    deleted_at: null,
  };

  if (existing) {
    await knex('unlisted_companies').where({ id: existing.id }).update(row);
    companyId = existing.id;
  } else {
    const [inserted] = await knex('unlisted_companies')
      .insert({
        ...row,
        created_by: actorId,
      })
      .returning(['id']);

    companyId = inserted.id;
  }

  if (company.fundamentals) {
    const fundamentals = company.fundamentals;
    const existingFundamentals = await knex('unlisted_company_fundamentals')
      .where({ unlisted_company_id: companyId })
      .first();

    if (existingFundamentals) {
      await knex('unlisted_company_fundamentals')
        .where({ unlisted_company_id: companyId })
        .update({
          ...fundamentals,
          updated_at: knex.fn.now(),
        });
    } else {
      await knex('unlisted_company_fundamentals').insert({
        unlisted_company_id: companyId,
        ...fundamentals,
      });
    }
  }

  await knex('unlisted_company_board_members').where({ unlisted_company_id: companyId }).del();

  if (company.board_members?.length) {
    await knex('unlisted_company_board_members').insert(
      company.board_members.map((member) => ({
        unlisted_company_id: companyId,
        ...member,
      }))
    );
  }

  await knex('unlisted_company_documents').where({ unlisted_company_id: companyId }).del();

  if (company.documents?.length) {
    await knex('unlisted_company_documents').insert(
      company.documents.map((doc) => ({
        unlisted_company_id: companyId,
        ...doc,
      }))
    );
  }

  return companyId;
}

exports.seed = async function (knex) {
  const actorId = await getSeedActorId(knex);
  const sectorIdBySlug = {};

  for (const sector of SECTORS) {
    sectorIdBySlug[sector.slug] = await upsertSector(knex, sector, actorId);
  }

  for (const company of COMPANIES) {
    const sectorId = sectorIdBySlug[company.sectorSlug];

    if (!sectorId) {
      continue;
    }

    await upsertCompany(knex, company, sectorId, actorId);
  }
};
