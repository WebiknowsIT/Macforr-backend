const asyncHandler = require('../../../shared/utils/asyncHandler');
const corporateCardsService = require('../services/corporateCards.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}
const getFilters = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.getFilters();

  res.json({
    success: true,
    message: 'Corporate card filters fetched successfully',
    data,
  });
});

const listCards = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listCards({ query: req.query });

  res.json({
    success: true,
    message: 'Corporate cards fetched successfully',
    data,
  });
});

const getCard = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.getCardById({ cardId: req.params.id });

  res.json({
    success: true,
    message: 'Corporate card fetched successfully',
    data,
  });
});

const compareCards = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.compareCards({ payload: req.body });

  res.json({
    success: true,
    message: 'Corporate cards compared successfully',
    data,
  });
});

const applyForCard = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.applyForCard({
    userId: req.user.id,
    cardId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Corporate card application submitted successfully',
    data,
  });
});

const listApplications = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listApplications({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Corporate card applications fetched successfully',
    data,
  });
});

const getApplication = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.getApplicationById({
    userId: req.user.id,
    applicationId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Corporate card application fetched successfully',
    data,
  });
});

const cancelApplication = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.cancelApplication({
    userId: req.user.id,
    applicationId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Corporate card application cancelled successfully',
    data,
  });
});

module.exports = {
  getFilters,
  listCards,
  getCard,
  compareCards,
  applyForCard,
  listApplications,
  getApplication,
  cancelApplication,
};
