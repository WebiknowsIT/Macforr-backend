const asyncHandler = require('../../../shared/utils/asyncHandler');
const appVersionService = require('../../../shared/services/appVersion.service');

function createAppVersionController(app) {
  return asyncHandler(async (req, res) => {
    const data = await appVersionService.getAppVersion({
      app,
      currentVersion: req.query.currentVersion || req.query.version || req.get('x-app-version'),
    });

    res.json({
      success: true,
      data,
    });
  });
}

const listAppVersions = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: 'App versions fetched successfully',
    data: await appVersionService.listAppVersions(),
  });
});

const updateAppVersion = asyncHandler(async (req, res) => {
  const data = await appVersionService.updateAppVersion({
    app: req.params.app,
    payload: req.body || {},
  });

  res.json({
    success: true,
    message: 'App version updated',
    data,
  });
});

module.exports = {
  createAppVersionController,
  listAppVersions,
  updateAppVersion,
};
