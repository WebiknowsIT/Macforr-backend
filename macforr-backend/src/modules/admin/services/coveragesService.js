const { createLookupMasterService } = require('./lookupMasterService');

module.exports = createLookupMasterService({
  table: 'coverages',
  label: 'Coverage',
  referenceType: 'coverage',
  linkedChecks: [
    {
      table: 'corporate_coverages',
      column: 'coverage_id',
      message: 'Cannot delete coverage linked to corporates',
    },
  ],
});
