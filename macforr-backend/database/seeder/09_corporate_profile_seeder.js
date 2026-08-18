/**
 * Seed corporate profile manage fields + portfolio holdings for demo corporates.
 *
 * Run: knex seed:run --specific=09_corporate_profile_seeder.js
 */
const DEMO_EMAILS = [
  process.env.ORDERS_SEED_EMAIL || 'orders.demo@dummy.local',
  'signupcorp@test.com',
];

const HOLDINGS = [
  {
    type: 'gold',
    name: 'Gold 24K',
    invested_amount: 250000,
    current_value: 278500,
    change_percent: 11.4,
    meta: { unit: 'grams', provider: 'safegold_placeholder' },
  },
  {
    type: 'silver',
    name: 'Silver',
    invested_amount: 80000,
    current_value: 84500,
    change_percent: 5.6,
    meta: { unit: 'grams' },
  },
  {
    type: 'unlisted_share',
    name: 'Unlisted Shares',
    invested_amount: 500000,
    current_value: 612000,
    change_percent: 22.4,
    meta: { holdings_count: 3 },
  },
  {
    type: 'fd',
    name: 'Fixed Deposit',
    invested_amount: 300000,
    current_value: 322500,
    change_percent: 7.5,
    meta: { tenure_months: 12 },
  },
  {
    type: 'ipo',
    name: 'IPO Allocations',
    invested_amount: 150000,
    current_value: 168000,
    change_percent: 12.0,
    meta: { applications: 2 },
  },
];

exports.seed = async function (knex) {
  const users = await knex('users')
    .whereNull('deleted_at')
    .whereIn('email', DEMO_EMAILS)
    .select('id', 'email', 'name');

  if (!users.length) {
    console.log(
      '[09_corporate_profile_seeder] No demo users found. Run orders/signup seeds first.'
    );
    return;
  }

  for (const user of users) {
    const corporate = await knex('corporates')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    if (!corporate) {
      continue;
    }

    const isOrdersDemo = user.email === DEMO_EMAILS[0];

    await knex('corporates')
      .where({ id: corporate.id })
      .update({
        bio:
          corporate.bio ||
          (isOrdersDemo
            ? 'Building modern financial products for Indian MSMEs. Passionate about inclusive capital access.'
            : 'Corporate founder focused on growth, governance, and investor trust.'),
        work_location: corporate.work_location || 'Bangalore',
        intro_video_url:
          corporate.intro_video_url ||
          'https://www.w3schools.com/html/mov_bbb.mp4',
        is_profile_verified: true,
        boost_enabled: true,
        boost_message:
          corporate.boost_message ||
          'BOOST YOUR PROFILE and get noticed more! 15% discount for 3 months.',
        boost_discount_percent: corporate.boost_discount_percent ?? 15,
        tagline:
          corporate.tagline ||
          (isOrdersDemo
            ? 'Smart capital for growing businesses'
            : 'Trusted corporate on Macforr'),
        description:
          corporate.description ||
          'We help businesses raise capital, access loans and corporate cards, and connect with investors.',
        linkedin: corporate.linkedin || 'https://www.linkedin.com/company/macforr',
        website: corporate.website || 'https://macforr.example.com',
        head_office: corporate.head_office || 'Bengaluru, Karnataka, India',
        established: corporate.established || '2019',
        logo_url:
          corporate.logo_url ||
          'https://ui-avatars.com/api/?name=Macforr&background=0f172a&color=fff',
        cover_image:
          corporate.cover_image ||
          'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1200',
        updated_at: knex.fn.now(),
      });

    await knex('users')
      .where({ id: user.id })
      .update({
        name: isOrdersDemo ? "Arpitha D'Souza" : user.name || 'Corp Owner',
        updated_at: knex.fn.now(),
      });

    await knex('corporate_portfolio_holdings')
      .where({ corporate_id: corporate.id })
      .del();

    await knex('corporate_portfolio_holdings').insert(
      HOLDINGS.map((row) => ({
        corporate_id: corporate.id,
        type: row.type,
        name: row.name,
        invested_amount: row.invested_amount,
        current_value: row.current_value,
        change_percent: row.change_percent,
        meta: JSON.stringify(row.meta),
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      }))
    );

    const existingDocs = await knex('corporate_documents')
      .where({ corporate_id: corporate.id })
      .whereNull('deleted_at')
      .count('* as count')
      .first();

    if (Number(existingDocs.count || 0) === 0) {
      await knex('corporate_documents').insert([
        {
          corporate_id: corporate.id,
          type: 'important',
          label: 'Board resolution',
          document_number: 'BR-001',
          file_url: 'https://files.example.com/board-resolution.pdf',
          status: 'approved',
          created_at: knex.fn.now(),
          updated_at: knex.fn.now(),
        },
        {
          corporate_id: corporate.id,
          type: 'important',
          label: 'MOA addendum',
          document_number: null,
          file_url: 'https://files.example.com/moa-addendum.pdf',
          status: 'pending',
          created_at: knex.fn.now(),
          updated_at: knex.fn.now(),
        },
        {
          corporate_id: corporate.id,
          type: 'pan',
          document_number: 'ABCDE1234F',
          file_url: 'https://files.example.com/pan.pdf',
          status: 'approved',
          created_at: knex.fn.now(),
          updated_at: knex.fn.now(),
        },
        {
          corporate_id: corporate.id,
          type: 'gst',
          document_number: '29ABCDE1234F1Z5',
          file_url: 'https://files.example.com/gst.pdf',
          status: 'approved',
          created_at: knex.fn.now(),
          updated_at: knex.fn.now(),
        },
        {
          corporate_id: corporate.id,
          type: 'incorporation',
          document_number: null,
          file_url: 'https://files.example.com/coi.pdf',
          status: 'pending',
          created_at: knex.fn.now(),
          updated_at: knex.fn.now(),
        },
      ]);
    } else {
      const importantCount = await knex('corporate_documents')
        .where({ corporate_id: corporate.id, type: 'important' })
        .whereNull('deleted_at')
        .count('* as count')
        .first();

      if (Number(importantCount.count || 0) === 0) {
        await knex('corporate_documents').insert([
          {
            corporate_id: corporate.id,
            type: 'important',
            label: 'Board resolution',
            document_number: 'BR-001',
            file_url: 'https://files.example.com/board-resolution.pdf',
            status: 'approved',
            created_at: knex.fn.now(),
            updated_at: knex.fn.now(),
          },
          {
            corporate_id: corporate.id,
            type: 'important',
            label: 'MOA addendum',
            document_number: null,
            file_url: 'https://files.example.com/moa-addendum.pdf',
            status: 'pending',
            created_at: knex.fn.now(),
            updated_at: knex.fn.now(),
          },
        ]);
      }
    }

    console.log(
      `[09_corporate_profile_seeder] Profile seeded for ${user.email} (corporate #${corporate.id})`
    );
  }
};
