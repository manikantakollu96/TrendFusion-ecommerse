const { ApiError } = require('../utils/api-error');
const { asyncHandler } = require('../utils/async-handler');

function requireResourceOwnership({
  loadResource,
  getOwnerId,
  getAuthenticatedOwnerId = (req) => req.auth.userId,
  assignTo = 'ownedResource',
  allowRoles = ['ADMIN'],
}) {
  if (typeof loadResource !== 'function' || typeof getOwnerId !== 'function') {
    throw new TypeError('loadResource and getOwnerId functions are required');
  }

  return asyncHandler(async (req, res, next) => {
    if (!req.auth) throw new ApiError(401, 'Sign in to continue.', [], 'AUTHENTICATION_REQUIRED');
    const resource = await loadResource(req);
    if (!resource) {
      throw new ApiError(404, 'Resource not found.', [], 'RESOURCE_NOT_FOUND');
    }
    if (!allowRoles.includes(req.auth.role) && String(getOwnerId(resource)) !== String(getAuthenticatedOwnerId(req))) {
      // Return the same result for missing and foreign resources to avoid confirming IDs.
      throw new ApiError(404, 'Resource not found.', [], 'RESOURCE_NOT_FOUND');
    }
    req[assignTo] = resource;
    return next();
  });
}

module.exports = { requireResourceOwnership };
