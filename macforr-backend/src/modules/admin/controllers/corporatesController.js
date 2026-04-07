const corporatesService = require('../services/corporatesService');
const { asyncHandler, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await corporatesService.listCorporates({ query: req.query });

  res.json({
    success: true,
    message: 'Corporate list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await corporatesService.getCorporateDetails(parseId(req.params.id, 'corporate id'));

  res.json({
    success: true,
    message: 'Corporate details fetched successfully',
    data,
  });
});

module.exports = {
  index,
  show,
};
