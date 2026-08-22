const statesService = require('../services/statesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(statesService, 'State');
