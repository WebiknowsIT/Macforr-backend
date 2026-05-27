const companyPriceHistoryService = require('../services/companyPriceHistoryService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await companyPriceHistoryService.listCompanyPriceHistory({
    companyId: parseId(req.params.id, 'company id'),
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Company price history fetched successfully',
    data,
  });
});

const upsert = asyncHandler(async (req, res) => {
  const data = await companyPriceHistoryService.upsertCompanyPriceHistory({
    companyId: parseId(req.params.id, 'company id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company price history updated successfully',
    data,
  });
});

module.exports = {
  index,
  upsert,
};
