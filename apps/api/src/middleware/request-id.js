const crypto = require('node:crypto');

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;

function requestId(req, res, next) {
  const supplied = req.get('x-request-id');
  req.id = supplied && SAFE_REQUEST_ID.test(supplied) ? supplied : crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  return next();
}

module.exports = { requestId };
