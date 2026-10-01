const asyncHandler = require('../../../shared/utils/asyncHandler');
const announcementsService = require('../services/announcements.service');
const {
  pickCorporateAnnouncementFiles,
} = require('../../../shared/middlewares/upload.middleware');

const listCategories = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    message: 'Announcement categories fetched successfully',
    data: announcementsService.listCategories(),
  });
});

const listAnnouncements = asyncHandler(async (req, res) => {
  const data = await announcementsService.listAnnouncements({
    userId: req.user.id,
    query: req.query,
    req,
  });

  res.json({
    success: true,
    message: 'Announcements fetched successfully',
    data,
  });
});

const getAnnouncement = asyncHandler(async (req, res) => {
  const data = await announcementsService.getAnnouncement({
    userId: req.user.id,
    announcementId: req.params.id,
    req,
  });

  res.json({
    success: true,
    message: 'Announcement fetched successfully',
    data,
  });
});

const createAnnouncement = asyncHandler(async (req, res) => {
  const data = await announcementsService.createAnnouncement({
    userId: req.user.id,
    payload: req.body || {},
    files: pickCorporateAnnouncementFiles(req),
    req,
  });

  res.status(201).json({
    success: true,
    message:
      data.status === 'published'
        ? 'Announcement published successfully'
        : 'Announcement draft saved successfully',
    data,
  });
});

const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = await announcementsService.updateAnnouncement({
    userId: req.user.id,
    announcementId: req.params.id,
    payload: req.body || {},
    files: pickCorporateAnnouncementFiles(req),
    req,
  });

  res.json({
    success: true,
    message: 'Announcement updated successfully',
    data,
  });
});

const publishAnnouncement = asyncHandler(async (req, res) => {
  const data = await announcementsService.publishAnnouncement({
    userId: req.user.id,
    announcementId: req.params.id,
    req,
  });

  res.json({
    success: true,
    message: 'Announcement published successfully',
    data,
  });
});

const deleteAnnouncement = asyncHandler(async (req, res) => {
  const data = await announcementsService.deleteAnnouncement({
    userId: req.user.id,
    announcementId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Announcement deleted successfully',
    data,
  });
});

module.exports = {
  listCategories,
  listAnnouncements,
  getAnnouncement,
  createAnnouncement,
  updateAnnouncement,
  publishAnnouncement,
  deleteAnnouncement,
};
