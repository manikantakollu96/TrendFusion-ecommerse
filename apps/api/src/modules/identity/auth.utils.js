const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { getEnv } = require('../../config/env');

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(userId, purpose, code) {
  return crypto.createHmac('sha256', getEnv().otpHashSecret).update(`${userId}:${purpose}:${code}`).digest('hex');
}

function equalHash(left, right) {
  if (!left || !right) return false;
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function durationMilliseconds(duration) {
  const match = /^(\d+)([smhd])$/.exec(duration);
  if (!match) throw new Error('Unsupported duration format');
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  return Number(match[1]) * unit;
}

function signAccess(user, sessionId) {
  const env = getEnv();
  return jwt.sign({ role: user.role, typ: 'access', sid: String(sessionId) }, env.accessSecret, {
    jwtid: crypto.randomUUID(),
    subject: String(user._id),
    expiresIn: env.accessTtl,
    issuer: 'trendfusion-api',
    audience: 'trendfusion-web',
  });
}

function signRefresh(user, sessionId, expiresAt) {
  const env = getEnv();
  return jwt.sign({ role: user.role, typ: 'refresh', sid: String(sessionId) }, env.refreshSecret, {
    jwtid: crypto.randomUUID(),
    subject: String(user._id),
    expiresIn: Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
    issuer: 'trendfusion-api',
    audience: 'trendfusion-web',
  });
}

module.exports = { digest, generateOtp, hashOtp, equalHash, durationMilliseconds, signAccess, signRefresh };
