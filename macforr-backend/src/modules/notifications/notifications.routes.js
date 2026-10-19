const express = require('express');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const asyncHandler = require('../../shared/utils/asyncHandler');
const AppError = require('../../shared/errors/AppError');
const pushService = require('../../shared/services/push.service');

const router = express.Router();

/**
 * Test push: sends one FCM message and returns Firebase's result per token.
 * Omit fcm_token to send to every token saved for the logged-in user.
 */
router.post(
  '/send-fcm-notification',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { fcm_token: fcmToken, title, message, description } = req.body || {};

    const errors = [];
    if (!title) errors.push('title is required');
    if (!message) errors.push('message is required');
    if (errors.length) {
      throw new AppError(errors.join(', '), 400);
    }

    const data = await pushService.sendTestPush({
      userId: req.user.id,
      token: fcmToken,
      title: String(title),
      body: String(message),
      description: description ? String(description) : null,
    });

    res.status(data.sent ? 200 : 502).json({
      success: data.sent > 0,
      message: data.sent
        ? 'Notification sent to Firebase'
        : 'Firebase did not accept the notification. See results for the reason.',
      data,
    });
  })
);

module.exports = router;
