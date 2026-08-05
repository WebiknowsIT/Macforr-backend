const { createLookupMasterService } = require('./lookupMasterService');

module.exports = createLookupMasterService({
  table: 'business_types',
  label: 'Business type',
  referenceType: 'business_type',
  linkedChecks: [
    {
      table: 'corporates',
      column: 'business_type_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete business type linked to corporates',
    },
  ],
});
