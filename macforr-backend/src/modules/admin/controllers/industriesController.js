const industriesService = require('../services/industriesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(industriesService, 'Industry');
