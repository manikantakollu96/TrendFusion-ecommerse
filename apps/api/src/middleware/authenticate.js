const jwt = require('jsonwebtoken');
const { User, SellerProfile, Session } = require('../database/models');
const { getEnv } = require('../config/env');
const { ACCESS_COOKIE, REFRESH_COOKIE } = require('../modules/identity/auth.cookies');
const { sendFailure } = require('../utils/api-response');

const fail = (res, status, code, message) => sendFailure(res, { status, message, errors: [{ code }] });

async function authenticate(req, res, next) {
  try {
    const token = req.cookies && req.cookies[ACCESS_COOKIE];
    if (!token) return fail(res, 401, 'AUTHENTICATION_REQUIRED', 'Sign in to continue.');

    const payload = jwt.verify(token, getEnv().accessSecret, {
      issuer: 'trendfusion-api',
      audience: 'trendfusion-web',
    });
    if (payload.typ !== 'access' || !payload.sub || !payload.sid) {
      return fail(res, 401, 'INVALID_ACCESS_TOKEN', 'Sign in to continue.');
    }

    const session = await Session.findOne({
      _id: payload.sid,
      user: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).select('_id');
    if (!session) {
      return fail(res, 401, 'SESSION_EXPIRED', 'Sign in to continue.');
    }

    const user = await User.findOne({ _id: payload.sub, status: 'active' }).select('name email role emailVerifiedAt');
    if (!user || user.role !== payload.role || (user.role !== 'ADMIN' && !user.emailVerifiedAt)) {
      return fail(res, 401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable.');
    }

    if (user.role === 'SELLER') {
      const profile = await SellerProfile.findOne({ user: user._id }).select('approvalStatus');
      if (!profile || !['approved', 'pending_reapproval'].includes(profile.approvalStatus)) {
        return fail(res, 403, 'SELLER_NOT_APPROVED', 'Seller account is not approved.');
      }
      req.auth = {
        userId: user._id,
        role: user.role,
        user,
        sellerProfileId: profile._id,
        sellerApprovalStatus: profile.approvalStatus,
      };
    } else {
      req.auth = { userId: user._id, role: user.role, user };
    }
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return fail(res, 401, 'INVALID_ACCESS_TOKEN', 'Sign in to continue.');
    }
    return next(error);
  }
}

function optionalAuthenticate(req, res, next) {
  const hasAccessCookie = Boolean(req.cookies && req.cookies[ACCESS_COOKIE]);
  const hasRefreshCookie = Boolean(req.cookies && req.cookies[REFRESH_COOKIE]);
  if (!hasAccessCookie && !hasRefreshCookie) {
    req.auth = null;
    return next();
  }
  return authenticate(req, res, next);
}

module.exports = { authenticate, optionalAuthenticate };
