const pino = require('pino');
const { getEnv } = require('../config/env');

const logger = pino({
  level: getEnv().logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'password',
      'passwordHash',
      'otp',
      'token',
      'refreshToken',
      'accessToken',
      'SMTP_PASSWORD',
    ],
    censor: '[REDACTED]',
  },
});

function requestLogger(req, res, next) {
  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const fields = {
      requestId: req.id,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      userId: req.auth && String(req.auth.userId),
    };
    if (res.statusCode >= 500) logger.error(fields, 'request completed');
    else if (res.statusCode >= 400) logger.warn(fields, 'request completed');
    else logger.info(fields, 'request completed');
  });
  return next();
}

module.exports = { logger, requestLogger };
