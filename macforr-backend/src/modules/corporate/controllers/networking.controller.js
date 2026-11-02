const asyncHandler = require('../../../shared/utils/asyncHandler');
const networkingService = require('../services/networking.service');
const analyticsService = require('../services/analytics.service');
const { pickNetworkingReelFile } = require('../../../shared/middlewares/upload.middleware');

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

const getReelOptions = asyncHandler(async (req, res) => {
  const data = await networkingService.getReelOptions();

  res.json({
    success: true,
    message: 'Reel campaign options fetched successfully',
    data,
  });
});

const uploadReelCreative = asyncHandler(async (req, res) => {
  const data = await networkingService.uploadReelCreative({
    file: req.file,
    req,
  });

  res.json({
    success: true,
    message: 'Reel creative uploaded successfully',
    data,
  });
});

const previewReel = asyncHandler(async (req, res) => {
  const data = await networkingService.previewReel({
    userId: req.user.id,
    payload: req.body,
  });

  res.json({
    success: true,
    message: 'Reel preview fetched successfully',
    data,
  });
});

const estimateCampaign = asyncHandler(async (req, res) => {
  const data = await networkingService.estimateCampaign({
    payload: req.body,
  });

  res.json({
    success: true,
    message: 'Campaign estimate fetched successfully',
    data,
  });
});

const createReelCampaign = asyncHandler(async (req, res) => {
  const data = await networkingService.createReelCampaign({
    userId: req.user.id,
    payload: req.body,
    file: pickNetworkingReelFile(req) || req.file,
    req,
  });

  res.status(201).json({
    success: true,
    message: data.message || 'Campaign activated successfully',
    data,
  });
});

const updateCampaignBid = asyncHandler(async (req, res) => {
  const data = await networkingService.updateCampaignBid({
    userId: req.user.id,
    campaignId: req.params.id,
    payload: req.body,
    file: pickNetworkingReelFile(req) || req.file,
    req,
  });

  res.json({
    success: true,
    message: data.message || 'Campaign updated successfully',
    data,
  });
});

const startReelPayment = asyncHandler(async (req, res) => {
  const data = await networkingService.startReelPayment({
    userId: req.user.id,
    campaignId: req.params.id,
  });

  res.json({
    success: true,
    message: data.message || 'Payment order created',
    data,
  });
});

const verifyReelPayment = asyncHandler(async (req, res) => {
  const data = await networkingService.verifyReelPayment({
    userId: req.user.id,
    campaignId: req.params.id,
    payload: req.body || {},
  });

  res.json({
    success: true,
    message: data.message || 'Payment verified',
    data,
  });
});

const listMyReels = asyncHandler(async (req, res) => {
  const data = await networkingService.listMyReels({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Your reel campaigns fetched successfully',
    data,
  });
});

const getMyReelCampaign = asyncHandler(async (req, res) => {
  const data = await networkingService.getMyReelCampaign({
    userId: req.user.id,
    campaignId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Reel campaign fetched successfully',
    data,
  });
});

const getReelPerformance = asyncHandler(async (req, res) => {
  const data = await networkingService.getReelPerformance({
    userId: req.user.id,
    campaignId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Reel campaign performance fetched successfully',
    data,
  });
});

const deleteReel = asyncHandler(async (req, res) => {
  const data = await networkingService.deleteReel({
    userId: req.user.id,
    reelId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Completed ad deleted successfully',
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

  analyticsService
    .recordEvents({
      userId: req.user.id,
      events: [
        {
          event: 'page_view',
          businessId: data.id,
          source: req.query.source,
          reelId: req.query.reelId,
        },
      ],
    })
    .catch((error) => console.error('Page view tracking failed:', error.message));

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

const getReelReportReasons = asyncHandler(async (req, res) => {
  const data = networkingService.getReelReportReasons();

  res.json({
    success: true,
    message: 'Reel report reasons fetched successfully',
    data,
  });
});

const reportReel = asyncHandler(async (req, res) => {
  const data = await networkingService.reportReel({
    userId: req.user.id,
    reelId: req.params.id,
    payload: req.body,
  });

  res.status(201).json({
    success: true,
    message: data.title || 'Thank you for letting us know',
    data,
  });
});

module.exports = {
  createReelCampaign,
  deleteReel,
  estimateCampaign,
  getBusinessDetails,
  getMyReelCampaign,
  getReelOptions,
  getReelPerformance,
  getReelReportReasons,
  listBusinesses,
  listMyReels,
  listReels,
  listSaved,
  previewReel,
  reportReel,
  saveBusiness,
  saveReel,
  unsaveBusiness,
  unsaveReel,
  updateCampaignBid,
  startReelPayment,
  verifyReelPayment,
  uploadReelCreative,
};
