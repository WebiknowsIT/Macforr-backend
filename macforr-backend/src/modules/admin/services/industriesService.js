const { createLookupMasterService } = require('./lookupMasterService');

module.exports = createLookupMasterService({
  table: 'industries',
  label: 'Industry',
  referenceType: 'industry',
  linkedChecks: [
    {
      table: 'corporates',
      column: 'industry_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete industry linked to corporates',
    },
    {
      table: 'sub_categories',
      column: 'industry_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete industry linked to sub categories',
    },
  ],
});
