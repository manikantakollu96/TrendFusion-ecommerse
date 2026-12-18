const { asyncHandler } = require('../../utils/async-handler');
const { sendSuccess } = require('../../utils/api-response');
const service = require('./public-banner.service');

module.exports = {
  listHomeBanners: asyncHandler(async (_req, res) => sendSuccess(res, await service.listHomeBanners())),
};
