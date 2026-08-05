const asyncHandler = require('../../../shared/utils/asyncHandler');
const networkingService = require('../services/networking.service');

const listReels = asyncHandler(async (req, res) => {
  const data = await networkingService.listReels({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Reels fetched successfully',
    data,
  });
});

const listBusinesses = asyncHandler(async (req, res) => {
  const data = await networkingService.listBusinesses({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Businesses fetched successfully',
    data,
  });
});

const getBusinessDetails = asyncHandler(async (req, res) => {
  const data = await networkingService.getBusinessDetails({
    userId: req.user.id,
    businessId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Business details fetched successfully',
    data,
  });
});

const listSaved = asyncHandler(async (req, res) => {
  const data = await networkingService.listSaved({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Saved items fetched successfully',
    data,
  });
});

const saveBusiness = asyncHandler(async (req, res) => {
  const data = await networkingService.saveBusiness({
    userId: req.user.id,
    businessId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Business saved successfully',
    data,
  });
});

const unsaveBusiness = asyncHandler(async (req, res) => {
  const data = await networkingService.unsaveBusiness({
    userId: req.user.id,
    businessId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Business removed from saved',
    data,
  });
});

const saveReel = asyncHandler(async (req, res) => {
  const data = await networkingService.saveReel({
    userId: req.user.id,
    reelId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Reel saved successfully',
    data,
  });
});

const unsaveReel = asyncHandler(async (req, res) => {
  const data = await networkingService.unsaveReel({
    userId: req.user.id,
    reelId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Reel removed from saved',
    data,
  });
});

module.exports = {
  getBusinessDetails,
  listBusinesses,
  listReels,
  listSaved,
  saveBusiness,
  saveReel,
  unsaveBusiness,
  unsaveReel,
};
