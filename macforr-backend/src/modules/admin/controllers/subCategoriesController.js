const subCategoriesService = require('../services/subCategoriesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(subCategoriesService, 'Sub category');
