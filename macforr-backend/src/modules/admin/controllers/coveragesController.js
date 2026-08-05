const coveragesService = require('../services/coveragesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(coveragesService, 'Coverage');
