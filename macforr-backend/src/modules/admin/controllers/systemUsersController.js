const systemUsersService = require('../services/systemUsersService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await systemUsersService.listSystemUsers({ query: req.query });

  res.json({
    success: true,
    message: 'System user list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await systemUsersService.getSystemUserDetails(
    parseId(req.params.id, 'system user id')
  );

  res.json({
    success: true,
    message: 'System user details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await systemUsersService.addSystemUser({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'System user created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await systemUsersService.updateSystemUser({
    userId: parseId(req.params.id, 'system user id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'System user updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await systemUsersService.deleteSystemUser({
    userId: parseId(req.params.id, 'system user id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'System user deleted successfully',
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
