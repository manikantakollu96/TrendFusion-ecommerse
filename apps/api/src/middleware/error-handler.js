const mongoose = require('mongoose');
const { ZodError } = require('zod');
const { logger } = require('../utils/logger');
const { ApiError } = require('../utils/api-error');
const { sendFailure } = require('../utils/api-response');

function normalizeError(error) {
  if (error instanceof ApiError) return error;
  if (error && error.name === 'AuthError') {
    return new ApiError(error.status || 401, error.message, [{ code: error.code || 'AUTH_ERROR' }], error.code || 'AUTH_ERROR');
  }
  if (error instanceof ZodError) {
    return new ApiError(400, 'Request validation failed.', error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    })), 'VALIDATION_ERROR');
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return new ApiError(400, 'Request data is invalid.', Object.values(error.errors).map((item) => ({ field: item.path, message: item.message })), 'VALIDATION_ERROR');
  }
  if (error instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'A request value has an invalid format.', [{ field: error.path, message: 'Invalid value.' }], 'INVALID_VALUE');
  }
  if (error instanceof mongoose.Error.VersionError) {
    return new ApiError(409, 'This profile changed during your update. Reload it and try again.', [], 'CONCURRENT_UPDATE');
  }
  if (error && error.code === 11000) {
    return new ApiError(409, 'A record with those details already exists.', [{ code: 'DUPLICATE_VALUE' }], 'DUPLICATE_VALUE');
  }
  if (error && error.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large.', [], 'PAYLOAD_TOO_LARGE');
  }
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) {
    return new ApiError(400, 'Request body contains invalid JSON.', [], 'INVALID_JSON');
  }
  if (Number.isInteger(error && error.status) && error.status >= 400 && error.status < 500) {
    return new ApiError(error.status, error.message || 'Request could not be processed.', [], error.code || 'BAD_REQUEST');
  }
  return new ApiError(500, 'An unexpected error occurred.', [], 'INTERNAL_ERROR');
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const normalized = normalizeError(error);
  const context = { requestId: req.id, errorCode: normalized.code, statusCode: normalized.status };
  if (normalized.code === 'VALIDATION_ERROR') {
    logger.warn({ ...context, validationErrors: normalized.errors }, 'request validation failed');
  }
  else if (normalized.status >= 500) logger.error({ ...context, err: error }, 'request failed');
  else logger.warn(context, 'request rejected');

  return sendFailure(res, {
    status: normalized.status,
    message: normalized.message,
    errors: [{ code: normalized.code }, ...normalized.errors, ...(req.id ? [{ requestId: req.id }] : [])],
  });
}

module.exports = { errorHandler, normalizeError };
