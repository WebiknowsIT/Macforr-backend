const reelsService = require('../services/reelsService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await reelsService.listReels({ query: req.query });

  res.json({
    success: true,
    message: 'Reels list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await reelsService.getReelById(parseId(req.params.id, 'reel id'));

  res.json({
    success: true,
    message: 'Reel details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await reelsService.addReel({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Reel created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await reelsService.updateReel({
    reelId: parseId(req.params.id, 'reel id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Reel updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await reelsService.deleteReel({
    reelId: parseId(req.params.id, 'reel id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Reel deleted successfully',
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
