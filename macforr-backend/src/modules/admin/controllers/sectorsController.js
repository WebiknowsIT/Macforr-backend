const sectorsService = require('../services/sectorsService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await sectorsService.listSectors({ query: req.query });

  res.json({
    success: true,
    message: 'Sector list fetched successfully',
    data,
  });
});

const options = asyncHandler(async (req, res) => {
  const data = await sectorsService.listActiveSectors();

  res.json({
    success: true,
    message: 'Sector options fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await sectorsService.getSectorById(parseId(req.params.id, 'sector id'));

  res.json({
    success: true,
    message: 'Sector details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await sectorsService.addSector({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Sector created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await sectorsService.updateSector({
    sectorId: parseId(req.params.id, 'sector id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Sector updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await sectorsService.deleteSector({
    sectorId: parseId(req.params.id, 'sector id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Sector deleted successfully',
    data: [],
  });
});

module.exports = {
  index,
  options,
  show,
  store,
  update,
  destroy,
};
