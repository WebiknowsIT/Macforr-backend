exports.up = async function (knex) {
  const hasPanType = await knex.schema.hasColumn('investors', 'pan_type');

  if (!hasPanType) {
    await knex.schema.alterTable('investors', (table) => {
      table.string('pan_type', 20).nullable();
    });
  }
};

exports.down = async function (knex) {
  const hasPanType = await knex.schema.hasColumn('investors', 'pan_type');

  if (hasPanType) {
    await knex.schema.alterTable('investors', (table) => {
      table.dropColumn('pan_type');
    });
  }
};
