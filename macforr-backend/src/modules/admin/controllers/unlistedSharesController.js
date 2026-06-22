const unlistedSharesService = require('../services/unlistedSharesService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.listUnlistedShares({ query: req.query });

  res.json({
    success: true,
    message: 'Unlisted share list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.getUnlistedShareDetails(
    parseId(req.params.id, 'unlisted share id')
  );

  res.json({
    success: true,
    message: 'Unlisted share details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.addUnlistedShare({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Unlisted share created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.updateUnlistedShare({
    unlistedShareId: parseId(req.params.id, 'unlisted share id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Unlisted share updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await unlistedSharesService.deleteUnlistedShare({
    unlistedShareId: parseId(req.params.id, 'unlisted share id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Unlisted share deleted successfully',
    data: [],
  });
});

module.exports = {
  index,
  show,
  store,
  update,
  destroy,
};
