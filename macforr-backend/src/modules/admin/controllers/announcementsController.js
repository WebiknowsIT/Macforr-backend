const announcementsService = require('../services/announcementsService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await announcementsService.listAnnouncements({ query: req.query });
  res.json({
    success: true,
    message: 'Announcements list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await announcementsService.getAnnouncementById(parseId(req.params.id, 'announcement id'));
  res.json({
    success: true,
    message: 'Announcement details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  try{
    const data = await announcementsService.addAnnouncement({
      payload: req.body,
      actor: req.user,
      context: buildRequestContext(req),
    });
    res.status(201).json({
      success: true,
      message: 'Announcement created successfully',
      data,
    });
  }catch (error) {
    console.error('========== ANNOUNCEMENT ERROR ==========');
    console.error('Message:', error.message);
    console.error('Stack:', error.stack);
    console.error('Full Error:', error);
    console.error('========================================');

    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
      error: error.stack, // TEMPORARY
    });
  }
});

const update = asyncHandler(async (req, res) => {
  const data = await announcementsService.updateAnnouncement({
    announcementId: parseId(req.params.id, 'announcement id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.json({
    success: true,
    message: 'Announcement updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await announcementsService.deleteAnnouncement({
    announcementId: parseId(req.params.id, 'announcement id'),
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.json({
    success: true,
    message: 'Announcement deleted successfully',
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