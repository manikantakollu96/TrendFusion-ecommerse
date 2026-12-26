const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');
const service = require('./chat.service');

module.exports = {
  reply: asyncHandler(async (req, res) => sendSuccess(res, await service.reply(req.validatedBody.message, {
    auth: req.auth,
    history: req.validatedBody.history,
  }))),
};
