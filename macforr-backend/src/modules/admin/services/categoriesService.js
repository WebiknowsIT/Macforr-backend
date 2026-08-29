const { createLookupMasterService } = require('./lookupMasterService');

module.exports = createLookupMasterService({
  table: 'categories',
  label: 'Category',
  referenceType: 'category',
  linkedChecks: [
    {
      table: 'corporates',
      column: 'category_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete category linked to corporates',
    },
    {
      table: 'subcategories',
      column: 'category_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete category linked to subcategories',
    },
    {
      table: 'reels',
      column: 'category_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete category linked to reels',
    },
  ],
});
