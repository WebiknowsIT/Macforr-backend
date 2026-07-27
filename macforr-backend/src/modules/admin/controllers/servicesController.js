const servicesService = require('../services/servicesService');
const {
  asyncHandler,
  buildRequestContext,
  parseId,
} = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await servicesService.listServices({
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Services list fetched successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await servicesService.updateServiceStatus({
    serviceId: parseId(req.params.id, 'service id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Service status updated successfully',
    data,
  });
});

module.exports = {
  index,
  update,
};