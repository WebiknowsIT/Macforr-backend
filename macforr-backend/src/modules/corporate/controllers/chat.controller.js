const asyncHandler = require('../../../shared/utils/asyncHandler');
const chatService = require('../services/chat.service');

const notifyChatMessage = asyncHandler(async (req, res) => {
  const data = await chatService.notifyChatMessage({
    userId: req.user.id,
    conversationId: req.body?.conversationId,
    messageId: req.body?.messageId,
  });

  res.json({
    success: true,
    message: data.sent ? 'Chat notification sent' : 'Chat notification skipped',
    data,
  });
});

module.exports = {
  notifyChatMessage,
};
