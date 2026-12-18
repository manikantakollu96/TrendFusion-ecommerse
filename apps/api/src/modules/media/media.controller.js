const { asyncHandler } = require('../../utils/async-handler');
const { streamCloudinaryImage } = require('./media.service');

const serveCloudinaryImage = asyncHandler(async (req, res) => {
  await streamCloudinaryImage(req.query.url, res);
});

module.exports = { serveCloudinaryImage };
