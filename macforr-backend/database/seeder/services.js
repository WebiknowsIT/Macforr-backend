const SERVICES = [
  {
    user_type: 'investor',
    name: 'Personal Loan',
    is_enabled: true,
    config: {
      category: 'Lending',
    },
    status: 'active',
  },
  {
    user_type: 'corporate',
    name: 'Business Loan',
    is_enabled: true,
    config: {
      category: 'Lending',
    },
    status: 'active',
  },
  {
    user_type: 'investor',
    name: 'KYC Verification',
    is_enabled: true,
    config: {
      category: 'Compliance',
    },
    status: 'active',
  },
  {
    user_type: 'corporate',
    name: 'Payment Gateway',
    is_enabled: true,
    config: {
      category: 'Payments',
    },
    status: 'active',
  },
  {
    user_type: 'investor',
    name: 'Credit Score Check',
    is_enabled: true,
    config: {
      category: 'Analytics',
    },
    status: 'inactive',
  },
  {
    user_type: 'corporate',
    name: 'Email Notifications',
    is_enabled: true,
    config: {
      category: 'Communication',
    },
    status: 'active',
  },
  {
    user_type: 'corporate',
    name: 'SMS Notifications',
    is_enabled: true,
    config: {
      category: 'Communication',
    },
    status: 'active',
  },
  {
    user_type: 'investor',
    name: 'Document Upload',
    is_enabled: true,
    config: {
      category: 'Storage',
    },
    status: 'inactive',
  },
  {
    user_type: 'investor',
    name: 'Referral Program',
    is_enabled: true,
    config: {
      category: 'Marketing',
    },
    status: 'active',
  },
  {
    user_type: 'corporate',
    name: 'Customer Support Chat',
    is_enabled: false,
    config: {
      category: 'Support',
    },
    status: 'inactive',
  },
];

async function getActorId(knex) {
  const user = await knex('users')
    .whereIn('role', ['superadmin', 'admin'])
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .first();

  return user?.id ?? null;
}

exports.seed = async function (knex) {
  const actorId = await getActorId(knex);

  for (const item of SERVICES) {
    const existing = await knex('services')
      .where({
        user_type: item.user_type,
        name: item.name,
      })
      .whereNull('deleted_at')
      .first();

    const row = {
      user_type: item.user_type,
      name: item.name,
      is_enabled: item.is_enabled,
      config: JSON.stringify(item.config),
      status: item.status,
      updated_by: actorId,
      updated_at: knex.fn.now(),
      deleted_at: null,
    };

    if (existing) {
      await knex('services')
        .where({ id: existing.id })
        .update(row);
    } else {
      await knex('services').insert({
        ...row,
        created_by: actorId,
        created_at: knex.fn.now(),
      });
    }
  }
};