const categoriesService = require('../services/categoriesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(categoriesService, 'Category');
