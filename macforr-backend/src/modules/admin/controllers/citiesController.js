const citiesService = require('../services/citiesService');
const { createLookupMasterController } = require('./lookupMasterController');

module.exports = createLookupMasterController(citiesService, 'City');
