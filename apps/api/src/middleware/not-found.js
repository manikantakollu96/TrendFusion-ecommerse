const { ApiError } = require('../utils/api-error');

function notFound(req, res, next) {
  return next(new ApiError(404, 'The requested endpoint was not found.', [], 'ROUTE_NOT_FOUND'));
}

module.exports = { notFound };
