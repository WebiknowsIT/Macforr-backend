const { createLookupMasterService } = require('./lookupMasterService');

module.exports = createLookupMasterService({
  table: 'states',
  label: 'State',
  referenceType: 'state',
  linkedChecks: [
    {
      table: 'cities',
      column: 'state_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete state linked to cities',
    },
    {
      table: 'reels',
      column: 'state_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete state linked to reels',
    },
  ],
});
