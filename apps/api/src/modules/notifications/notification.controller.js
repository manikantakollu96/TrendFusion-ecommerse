const service = require('./notification.api.service');
const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');

module.exports = {
  list: asyncHandler(async (req, res) => sendSuccess(res, await service.list(req.auth.userId, req.validatedQuery))),
  markRead: asyncHandler(async (req, res) => sendSuccess(res, await service.setRead(req.auth.userId, req.validatedParams.notificationId, true))),
  markUnread: asyncHandler(async (req, res) => sendSuccess(res, await service.setRead(req.auth.userId, req.validatedParams.notificationId, false))),
  markAllRead: asyncHandler(async (req, res) => sendSuccess(res, await service.markAllRead(req.auth.userId))),
};
