const cors = require('cors');
const helmet = require('helmet');
const { getEnv } = require('./env');
const { ApiError } = require('../utils/api-error');

function createCorsOptions() {
  const { webOrigins } = getEnv();
  return {
    origin(origin, callback) {
      if (!origin || webOrigins.includes(origin)) return callback(null, true);
      return callback(new ApiError(403, 'Request origin is not allowed.', [], 'ORIGIN_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID', 'RateLimit', 'RateLimit-Policy'],
    optionsSuccessStatus: 204,
    maxAge: 600,
  };
}

function securityHeaders() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  });
}

module.exports = { corsMiddleware: cors(createCorsOptions()), securityHeaders };
