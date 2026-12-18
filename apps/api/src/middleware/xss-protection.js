const xss = require('xss');

const sanitizer = new xss.FilterXSS({
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
});
const sensitiveKeys = /password|otp|token|secret/i;

function sanitizeTree(value, key = '') {
  if (typeof value === 'string') return sensitiveKeys.test(key) ? value : sanitizer.process(value);
  if (Array.isArray(value)) return value.map((item) => sanitizeTree(item, key));
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, sanitizeTree(child, childKey)]));
  }
  return value;
}

function xssProtection(req, res, next) {
  req.body = sanitizeTree(req.body || {});
  req.safeQuery = sanitizeTree(req.query || {});
  return next();
}

module.exports = { xssProtection, sanitizeTree };
