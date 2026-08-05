const bcrypt = require('bcrypt');

const SEED_PASSWORD = process.env.CORPORATE_SEED_PASSWORD || 'Corporate@123';

async function getIdBySlug(knex, table, slug) {
  const row = await knex(table)
    .where({ slug })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new Error(`Missing seed lookup: ${table}.${slug}`);
  }

  return row.id;
}

async function upsertUser(knex, { name, email, phone, role }, hashedPassword) {
  const existing = await knex('users')
    .whereNull('deleted_at')
    .where((qb) => {
      qb.where({ email }).orWhere({ phone });
    })
    .first();

  if (existing) {
    await knex('users')
      .where({ id: existing.id })
      .update({
        name,
        email,
        phone,
        role,
        status: 'active',
        updated_at: knex.fn.now(),
      });

    return existing.id;
  }

  const [inserted] = await knex('users')
    .insert({
      name,
      email,
      phone,
      password: hashedPassword,
      role,
      status: 'active',
      phone_isd_code: '+91',
      skip_mobile_otp: true, // avoid any OTP assumptions for dummy data
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    })
    .returning(['id']);

  return inserted.id;
}

async function upsertCorporate(knex, corporate) {
  const {
    userId,
    company_name,
    registration_number,
    company_type,
    address,
    status,
    kyc_status,
    tagline,
    cover_image,
    description,
    established,
    website,
    linkedin,
    head_office,
    map_image,
    logo_url,
    industry_id,
    sub_category_id,
    business_type_id,
  } = corporate;

  const existing = await knex('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (existing) {
    await knex('corporates')
      .where({ id: existing.id })
      .update({
        company_name,
        registration_number,
        company_type,
        address,
        status,
        kyc_status,
        tagline,
        cover_image,
        description,
        established,
        website,
        linkedin,
        head_office,
        map_image,
        logo_url,
        industry_id,
        sub_category_id,
        business_type_id,
        updated_at: knex.fn.now(),
      });

    return existing.id;
  }

  const [inserted] = await knex('corporates')
    .insert({
      user_id: userId,
      company_name,
      registration_number,
      company_type,
      address,
      status,
      kyc_status,
      tagline,
      cover_image,
      description,
      established,
      website,
      linkedin,
      head_office,
      map_image,
      logo_url,
      industry_id,
      sub_category_id,
      business_type_id,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    })
    .returning(['id']);

  return inserted.id;
}

async function upsertCorporateCoverages(knex, { corporateId, coverageIds }) {
  // Keep idempotent: insert missing pairs only.
  for (const coverageId of coverageIds) {
    const existing = await knex('corporate_coverages')
      .where({ corporate_id: corporateId, coverage_id: coverageId })
      .first();

    if (!existing) {
      await knex('corporate_coverages').insert({
        corporate_id: corporateId,
        coverage_id: coverageId,
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
    }
  }
}

async function upsertReel(knex, { corporateId, video_uri, sponsored }) {
  const existing = await knex('reels')
    .where({
      corporate_id: corporateId,
      video_uri,
    })
    .whereNull('deleted_at')
    .first();

  if (existing) {
    await knex('reels')
      .where({ id: existing.id })
      .update({
        sponsored: Boolean(sponsored),
        status: 'active',
        deleted_at: null,
        updated_at: knex.fn.now(),
      });
    return;
  }

  await knex('reels').insert({
    corporate_id: corporateId,
    video_uri,
    sponsored: Boolean(sponsored),
    status: 'active',
    created_at: knex.fn.now(),
    updated_at: knex.fn.now(),
  });
}

exports.seed = async function (knex) {
  const hashedPassword = await bcrypt.hash(SEED_PASSWORD, 10);

  const corporatesToSeed = [
    {
      user: {
        name: 'KrishiBandhu Tech',
        email: 'krishibandhu@dummy.local',
        phone: '9000000001',
        role: 'corporate',
      },
      corporate: {
        company_name: 'KrishiBandhu Tech',
        registration_number: 'U12345KA2023PTC000001',
        company_type: 'Private Limited',
        address: 'Bengaluru, Karnataka, India',
        status: 'active',
        kyc_status: 'approved',

        tagline: 'Discover other businesses',
        cover_image:
          'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=900',
        description:
          'Smart IoT sensors and AI diagnostics helping Indian farmers maximize crop yields.',
        established: '2023',
        website: 'zeptonow.com',
        linkedin: 'linkedin.com/company/zepto',
        head_office:
          'KiranaKart Technologies Private Limited\nBengaluru, Karnataka, India',
        map_image:
          'https://images.unsplash.com/photo-1524661135-423995f22d0b?w=900',
        logo_url: 'https://placehold.co/160x160/0ea5e9/ffffff?text=KB',

        industry_slug: 'biotechnology',
        sub_category_slug: 'agritech',
        business_type_slug: 'product-services',
        coverage_slugs: ['bengaluru', 'hyderabad', 'india'],
      },
      reel: {
        video_uri: 'https://lorem.video/720p',
        sponsored: true,
      },
    },
    {
      user: {
        name: 'Vidyut Mobility',
        email: 'vidyut@dummy.local',
        phone: '9000000002',
        role: 'corporate',
      },
      corporate: {
        company_name: 'Vidyut Mobility',
        registration_number: 'U67890MH2022PTC000002',
        company_type: 'Private Limited',
        address: 'Mumbai, Maharashtra, India',
        status: 'active',
        kyc_status: 'approved',

        tagline: 'Ride cleaner. Reach faster.',
        cover_image:
          'https://images.unsplash.com/photo-1542362567-b07e54358753?w=900',
        description:
          'Affordable, high-range electric mobility solutions designed specifically for Indian roads.',
        established: '2021',
        website: 'vidyutmobility.com',
        linkedin: 'linkedin.com/company/vidyut-mobility',
        head_office:
          'Vidyut Mobility Private Limited\nMumbai, Maharashtra, India',
        map_image:
          'https://images.unsplash.com/photo-1504208434309-cb69f4fe52b0?w=900',
        logo_url: 'https://placehold.co/160x160/f59e0b/ffffff?text=VM',

        industry_slug: 'technology',
        sub_category_slug: 'saas',
        business_type_slug: 'services',
        coverage_slugs: ['bengaluru', 'mumbai', 'india'],
      },
      reel: {
        video_uri: 'https://lorem.video/720p_h264_10s',
        sponsored: false,
      },
    },
    {
      user: {
        name: 'FinCraft Advisors',
        email: 'fincraft@dummy.local',
        phone: '9000000003',
        role: 'corporate',
      },
      corporate: {
        company_name: 'FinCraft Advisors',
        registration_number: 'U11223DL2020PTC000003',
        company_type: 'Private Limited',
        address: 'New Delhi, Delhi NCR, India',
        status: 'active',
        kyc_status: 'approved',

        tagline: 'Smart finance for growing businesses',
        cover_image:
          'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=900',
        description:
          'Modern financial products and consulting for startups and established enterprises.',
        established: '2020',
        website: 'fincraftadvisors.in',
        linkedin: 'linkedin.com/company/fincraft-advisors',
        head_office: 'FinCraft Advisors\nNew Delhi, Delhi NCR, India',
        map_image:
          'https://images.unsplash.com/photo-1541542684-4d5f7f0f0b3b?w=900',
        logo_url: 'https://placehold.co/160x160/10b981/ffffff?text=FA',

        industry_slug: 'finance',
        sub_category_slug: 'fintech',
        business_type_slug: 'product',
        coverage_slugs: ['delhi-ncr', 'india', 'mumbai'],
      },
      reel: {
        video_uri: 'https://lorem.video/cat_128kbps',
        sponsored: false,
      },
    },
    {
      user: {
        name: 'AgriGrow Precision',
        email: 'agrigrow@dummy.local',
        phone: '9000000004',
        role: 'corporate',
      },
      corporate: {
        company_name: 'AgriGrow Precision',
        registration_number: 'U33445TN2024PTC000004',
        company_type: 'Private Limited',
        address: 'Chennai, Tamil Nadu, India',
        status: 'active',
        kyc_status: 'approved',

        tagline: 'Precision farming, made practical',
        cover_image:
          'https://images.unsplash.com/photo-1523348831629-1a6b7f3f4b5a?w=900',
        description:
          'Data-driven farming tools and advisory services to help farms increase yield sustainably.',
        established: '2024',
        website: 'agrigrowprecision.in',
        linkedin: 'linkedin.com/company/agrigrow-precision',
        head_office: 'AgriGrow Precision\nChennai, Tamil Nadu, India',
        map_image:
          'https://images.unsplash.com/photo-1520975958225-2f1f1c6b7b22?w=900',
        logo_url: 'https://placehold.co/160x160/ef4444/ffffff?text=AP',

        industry_slug: 'agriculture',
        sub_category_slug: 'precision-farming',
        business_type_slug: 'product-services',
        coverage_slugs: ['chennai', 'hyderabad', 'india'],
      },
      reel: {
        video_uri: 'https://lorem.video/720p_720p_next',
        sponsored: true,
      },
    },
  ];

  for (const item of corporatesToSeed) {
    const userId = await upsertUser(knex, item.user, hashedPassword);

    const industryId = await getIdBySlug(
      knex,
      'industries',
      item.corporate.industry_slug,
    );
    const subCategoryId = await getIdBySlug(
      knex,
      'sub_categories',
      item.corporate.sub_category_slug,
    );
    const businessTypeId = await getIdBySlug(
      knex,
      'business_types',
      item.corporate.business_type_slug,
    );

    const coverageIds = await Promise.all(
      item.corporate.coverage_slugs.map((slug) => getIdBySlug(knex, 'coverages', slug)),
    );

    const corporateId = await upsertCorporate(knex, {
      userId,
      company_name: item.corporate.company_name,
      registration_number: item.corporate.registration_number,
      company_type: item.corporate.company_type,
      address: item.corporate.address,
      status: item.corporate.status,
      kyc_status: item.corporate.kyc_status,
      tagline: item.corporate.tagline,
      cover_image: item.corporate.cover_image,
      description: item.corporate.description,
      established: item.corporate.established,
      website: item.corporate.website,
      linkedin: item.corporate.linkedin,
      head_office: item.corporate.head_office,
      map_image: item.corporate.map_image,
      logo_url: item.corporate.logo_url,
      industry_id: industryId,
      sub_category_id: subCategoryId,
      business_type_id: businessTypeId,
    });

    await upsertCorporateCoverages(knex, {
      corporateId,
      coverageIds,
    });

    await upsertReel(knex, {
      corporateId,
      video_uri: item.reel.video_uri,
      sponsored: item.reel.sponsored,
    });
  }
};

