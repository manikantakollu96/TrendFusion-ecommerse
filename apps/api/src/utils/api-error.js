class ApiError extends Error {
  constructor(status, message, errors = [], code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.code = code;
    Error.captureStackTrace?.(this, ApiError);
  }
}

module.exports = { ApiError };
