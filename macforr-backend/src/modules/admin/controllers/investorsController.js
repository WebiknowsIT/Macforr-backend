const investorsService = require('../services/investorsService');
const { asyncHandler, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await investorsService.listInvestors({ query: req.query });

  res.json({
    success: true,
    message: 'Investor list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await investorsService.getInvestorDetails(parseId(req.params.id, 'investor id'));

  res.json({
    success: true,
    message: 'Investor details fetched successfully',
    data,
  });
});

module.exports = {
  index,
  show,
};
