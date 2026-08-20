/**
 * Document metadata + parsed preview for Financial Information uploads.
 */
exports.up = async function (knex) {
  const columns = [
    ['document_type', (table) => table.string('document_type', 60).nullable()],
    ['reporting_period', (table) => table.string('reporting_period', 40).nullable()],
    ['file_name', (table) => table.string('file_name', 255).nullable()],
    ['file_size', (table) => table.integer('file_size').nullable()],
    ['mime_type', (table) => table.string('mime_type', 120).nullable()],
    ['audited', (table) => table.boolean('audited').nullable().defaultTo(false)],
    ['preview', (table) => table.jsonb('preview').nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('corporate_financials', name))) {
      await knex.schema.alterTable('corporate_financials', (table) => addColumn(table));
    }
  }
};

exports.down = async function (knex) {
  const columns = [
    'preview',
    'audited',
    'mime_type',
    'file_size',
    'file_name',
    'reporting_period',
    'document_type',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporate_financials', column)) {
      await knex.schema.alterTable('corporate_financials', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
