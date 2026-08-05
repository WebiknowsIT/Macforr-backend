const businessTypesService = require('../services/businessTypesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(businessTypesService, 'Business type');
