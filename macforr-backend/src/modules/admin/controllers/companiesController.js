const companiesService = require('../services/companiesService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const options = asyncHandler(async (req, res) => {
  const data = await companiesService.listActiveCompanies();

  res.json({
    success: true,
    message: 'Company options fetched successfully',
    data,
  });
});

const index = asyncHandler(async (req, res) => {
  const data = await companiesService.listCompanies({ query: req.query });

  res.json({
    success: true,
    message: 'Company list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await companiesService.getCompanyDetails(
    parseId(req.params.id, 'company id')
  );

  res.json({
    success: true,
    message: 'Company details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await companiesService.addCompany({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Company created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await companiesService.updateCompany({
    companyId: parseId(req.params.id, 'company id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await companiesService.deleteCompany({
    companyId: parseId(req.params.id, 'company id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company deleted successfully',
    data: [],
  });
});

module.exports = {
  options,
  index,
  show,
  store,
  update,
  destroy,
};
