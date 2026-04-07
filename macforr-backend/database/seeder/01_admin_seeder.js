const bcrypt = require('bcrypt');

exports.seed = async function (knex) {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@gmail.com';
  const adminPhone = process.env.ADMIN_PHONE || '9999999999';
  const adminName = process.env.ADMIN_NAME || 'Superadmin Admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const existingAdmin = await knex('users')
    .where('email', adminEmail)
    .orWhere('phone', adminPhone)
    .first();

  if (existingAdmin) {
    await knex('users')
      .where({ id: existingAdmin.id })
      .update({
        name: adminName,
        email: adminEmail,
        phone: adminPhone,
        password: hashedPassword,
        role: 'superadmin',
        status: 'active',
        updated_at: knex.fn.now(),
        deleted_at: null,
      });

    return;
  }

  await knex('users').insert({
    name: adminName,
    email: adminEmail,
    phone: adminPhone,
    password: hashedPassword,
    role: 'admin',
    status: 'active',
    created_at: knex.fn.now(),
    updated_at: knex.fn.now(),
  });
};
