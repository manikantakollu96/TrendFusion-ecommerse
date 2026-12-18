const { sendFailure } = require('../utils/api-response');
const { sanitizeTree } = require('./xss-protection');
const { logger } = require('../utils/logger');

function validateRequest(schemas = {}) {
  return (req, res, next) => {
    const validated = {};
    const errors = [];
    const inputs = {
      body: req.body || {},
      params: sanitizeTree(req.params || {}),
      query: req.safeQuery || req.query || {},
    };

    for (const location of ['params', 'query', 'body']) {
      const schema = schemas[location];
      if (!schema) continue;
      const result = schema.safeParse(inputs[location]);
      if (result.success) {
        validated[location] = result.data;
      } else {
        errors.push(...result.error.issues.map((issue) => {
          const field = [location, ...issue.path].join('.');
          logger.warn({
            requestId: req.id,
            method: req.method,
            path: req.originalUrl,
            field,
            issueCode: issue.code,
          }, 'request validation issue');
          return { field, message: issue.message };
        }));
      }
    }

    if (errors.length) {
      return sendFailure(res, {
        status: 400,
        errors,
      });
    }
    req.validated = validated;
    if (validated.body) req.validatedBody = validated.body;
    if (validated.params) req.validatedParams = validated.params;
    if (validated.query) req.validatedQuery = validated.query;
    return next();
  };
}

module.exports = { validateRequest };
