exports.up = async function (knex) {
  await knex.raw(`
    ALTER TABLE auth_otps DROP CONSTRAINT IF EXISTS auth_otps_purpose_check;
  `);
};

exports.down = async function (knex) {
  await knex.raw(`
    ALTER TABLE auth_otps
    ADD CONSTRAINT auth_otps_purpose_check
    CHECK (purpose IN ('login', 'signup_phone', 'signup_email'));
  `);
};
