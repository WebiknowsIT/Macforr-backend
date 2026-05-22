exports.up = async function (knex) {
  await knex.raw(`
    ALTER TABLE auth_otps
    ALTER COLUMN purpose TYPE varchar(32) USING purpose::text
  `);
};

exports.down = async function (knex) {
  await knex.raw(`
    ALTER TABLE auth_otps
    ALTER COLUMN purpose TYPE varchar(32) USING purpose::text
  `);
};
