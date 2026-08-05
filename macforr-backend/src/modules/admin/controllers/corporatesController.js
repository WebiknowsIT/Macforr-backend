const corporatesService = require('../services/corporatesService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await corporatesService.listCorporates({ query: req.query });

  res.json({
    success: true,
    message: 'Corporate list fetched successfully',
    data,
  });
});

const options = asyncHandler(async (req, res) => {
  const data = await corporatesService.listCorporateOptions();

  res.json({
    success: true,
    message: 'Corporate options fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await corporatesService.getCorporateDetails(
    parseId(req.params.id, 'corporate id')
  );

  res.json({
    success: true,
    message: 'Corporate details fetched successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await corporatesService.updateCorporate({
    corporateId: parseId(req.params.id, 'corporate id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Corporate updated successfully',
    data,
  });
});

module.exports = {
  index,
  options,
  show,
  update,
};
