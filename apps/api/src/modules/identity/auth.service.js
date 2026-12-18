const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { User, SellerProfile, Session } = require('../../database/models');
const { getEnv } = require('../../config/env');
const { sendOtpEmail } = require('./auth.mailer');
const { AuthError } = require('./auth.errors');
const { createAdminNotifications } = require('../notifications/notification.service');
const {
  digest,
  generateOtp,
  hashOtp,
  equalHash,
  durationMilliseconds,
  signAccess,
  signRefresh,
} = require('./auth.utils');

const OTP_MAX_ATTEMPTS = 5;
const GENERIC_RESET_RESPONSE = 'If the account is eligible, a password reset code will be sent.';

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}

function slugify(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
}

function createAuthBundle(user, session, refreshToken) {
  const env = getEnv();
  return {
    user: publicUser(user),
    accessToken: signAccess(user, session._id),
    refreshToken,
    accessMaxAge: durationMilliseconds(env.accessTtl),
    refreshMaxAge: Math.max(0, session.expiresAt.getTime() - Date.now()),
  };
}

async function createSession(user, request) {
  const env = getEnv();
  const session = new Session({
    user: user._id,
    familyId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + durationMilliseconds(env.refreshTtl)),
    userAgent: String(request.get('user-agent') || '').slice(0, 500),
    ipAddress: String(request.ip || '').slice(0, 64),
  });
  const refreshToken = signRefresh(user, session._id, session.expiresAt);
  session.refreshTokenHash = digest(refreshToken);
  await session.save();
  return createAuthBundle(user, session, refreshToken);
}

async function sendOtp(user, purpose) {
  const env = getEnv();
  if (purpose === 'password-reset' && user.passwordResetOtpSentAt && Date.now() - user.passwordResetOtpSentAt.getTime() < 60 * 1000) {
    throw new AuthError(429, 'OTP_COOLDOWN', 'Wait before requesting another reset code.');
  }
  const code = generateOtp();
  const now = new Date();
  const expiry = new Date(now.getTime() + env.otpTtlMinutes * 60 * 1000);
  if (purpose === 'email-verification') {
    user.emailOtpHash = hashOtp(user._id, purpose, code);
    user.emailOtpExpiresAt = expiry;
    user.emailOtpAttempts = 0;
    user.emailOtpSentAt = now;
  } else {
    user.passwordResetOtpHash = hashOtp(user._id, purpose, code);
    user.passwordResetOtpExpiresAt = expiry;
    user.passwordResetOtpAttempts = 0;
    user.passwordResetOtpSentAt = now;
  }
  await user.save();
  try {
    await sendOtpEmail({ to: user.email, code, purpose, expiresMinutes: env.otpTtlMinutes });
  } catch (error) {
    throw new AuthError(503, 'EMAIL_DELIVERY_FAILED', 'Email delivery is temporarily unavailable. Request a new code shortly.');
  }
}

function mapDuplicate(error) {
  if (error && error.code === 11000) {
    throw new AuthError(409, 'ACCOUNT_ALREADY_EXISTS', 'An account or store with those details already exists.');
  }
  throw error;
}

async function register({ name, email, phone, password, storeName, description, gstNumber, storeAddress }, role) {
  if (await User.exists({ email })) {
    throw new AuthError(409, 'ACCOUNT_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  const env = getEnv();
  const user = new User({
    name,
    email,
    phone: phone || '',
    passwordHash: await bcrypt.hash(password, env.bcryptRounds),
    role,
    status: 'active',
  });

  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      await user.save({ session: dbSession });
      if (role === 'SELLER') {
        const profile = new SellerProfile({
          user: user._id,
          storeName,
          slug: slugify(storeName),
          description: description || '',
          approvalStatus: 'pending',
          contactEmail: email,
          contactPhone: phone,
          gstNumber,
          storeAddress,
        });
        await profile.save({ session: dbSession });
        await createAdminNotifications({
          type: 'new_seller_registration',
          title: 'New seller registration',
          message: `${storeName} has submitted a seller registration.`,
          link: '/admin/sellers',
          data: { sellerProfileId: String(profile._id), sellerName: name, storeName },
        }, dbSession);
      }
    });
  } catch (error) {
    return mapDuplicate(error);
  } finally {
    await dbSession.endSession();
  }

  await sendOtp(user, 'email-verification');
  return { message: 'Account created. Check your email for the verification code.' };
}

async function registerUser(data) {
  return register(data, 'USER');
}

async function registerSeller(data) {
  return register(data, 'SELLER');
}

async function resendVerification(email) {
  const user = await User.findOne({ email }).select('+emailOtpSentAt');
  if (!user || user.emailVerifiedAt || user.status !== 'active') {
    return { message: 'If the account needs verification, a code will be sent.' };
  }
  if (user.emailOtpSentAt && Date.now() - user.emailOtpSentAt.getTime() < 60 * 1000) {
    throw new AuthError(429, 'OTP_COOLDOWN', 'Wait before requesting another verification code.');
  }
  await sendOtp(user, 'email-verification');
  return { message: 'If the account needs verification, a code will be sent.' };
}

async function verifyEmail({ email, otp }) {
  const user = await User.findOne({ email }).select('+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts');
  if (!user || user.emailVerifiedAt || !user.emailOtpHash) {
    throw new AuthError(400, 'INVALID_OTP', 'The verification code is invalid or expired.');
  }
  if (user.emailOtpAttempts >= OTP_MAX_ATTEMPTS || !user.emailOtpExpiresAt || user.emailOtpExpiresAt <= new Date()) {
    throw new AuthError(400, 'INVALID_OTP', 'The verification code is invalid or expired.');
  }
  if (!equalHash(user.emailOtpHash, hashOtp(user._id, 'email-verification', otp))) {
    user.emailOtpAttempts += 1;
    await user.save();
    throw new AuthError(400, 'INVALID_OTP', 'The verification code is invalid or expired.');
  }
  user.emailVerifiedAt = new Date();
  user.emailOtpHash = null;
  user.emailOtpExpiresAt = null;
  user.emailOtpAttempts = 0;
  user.emailOtpSentAt = null;
  await user.save();
  return { message: 'Email verified. You can now sign in.' };
}

async function login({ email, password }, allowedRole, request, account) {
  const user = account === undefined
    ? await User.findOne({ email }).select('+passwordHash')
    : account;
  const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !passwordMatches || user.status !== 'active' || user.role !== allowedRole) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  if (allowedRole !== 'ADMIN' && !user.emailVerifiedAt) {
    throw new AuthError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before signing in.');
  }
  if (allowedRole === 'SELLER') {
    const profile = await SellerProfile.findOne({ user: user._id }).select('approvalStatus');
    if (!profile || profile.approvalStatus !== 'approved') {
      const code = profile && profile.approvalStatus === 'rejected' ? 'SELLER_REJECTED' : 'SELLER_PENDING_APPROVAL';
      throw new AuthError(403, code, code === 'SELLER_REJECTED' ? 'Seller application was rejected.' : 'Seller account is awaiting admin approval.');
    }
  }
  user.lastLoginAt = new Date();
  await user.save();
  return createSession(user, request);
}

async function loginUser(data, request) {
  return login(data, 'USER', request);
}

async function loginSeller(data, request) {
  return login(data, 'SELLER', request);
}

async function loginAdmin(data, request) {
  return login(data, 'ADMIN', request);
}

async function loginAny(data, request) {
  const user = await User.findOne({ email: data.email }).select('+passwordHash');
  const role = user && ['USER', 'SELLER', 'ADMIN'].includes(user.role) ? user.role : 'USER';
  return login(data, role, request, user);
}

async function requestPasswordReset(email) {
  const user = await User.findOne({ email }).select('+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts +passwordResetOtpSentAt');
  if (user && user.status === 'active') {
    try {
      await sendOtp(user, 'password-reset');
    } catch (error) {
      // Keep the public response identical for existing and unknown accounts.
      console.error('Password reset email delivery failed:', error.code || 'MAIL_ERROR');
    }
  }
  return { message: GENERIC_RESET_RESPONSE };
}

async function resetPassword({ email, otp, newPassword }) {
  const user = await User.findOne({ email }).select('+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts');
  const valid = user
    && user.status === 'active'
    && user.passwordResetOtpHash
    && user.passwordResetOtpExpiresAt > new Date()
    && user.passwordResetOtpAttempts < OTP_MAX_ATTEMPTS
    && equalHash(user.passwordResetOtpHash, hashOtp(user._id, 'password-reset', otp));
  if (!valid) {
    if (user && user.passwordResetOtpHash && user.passwordResetOtpAttempts < OTP_MAX_ATTEMPTS) {
      user.passwordResetOtpAttempts += 1;
      await user.save();
    }
    throw new AuthError(400, 'INVALID_OTP', 'The reset code is invalid or expired.');
  }

  user.passwordHash = await bcrypt.hash(newPassword, getEnv().bcryptRounds);
  user.passwordResetOtpHash = null;
  user.passwordResetOtpExpiresAt = null;
  user.passwordResetOtpAttempts = 0;
  user.passwordResetOtpSentAt = null;
  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      await user.save({ session: dbSession });
      await Session.updateMany(
        { user: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        { session: dbSession },
      );
    });
  } finally {
    await dbSession.endSession();
  }
  return { message: 'Password reset. Sign in with your new password.' };
}

function verifyRefreshToken(token) {
  try {
    const payload = jwt.verify(token, getEnv().refreshSecret, {
      issuer: 'trendfusion-api',
      audience: 'trendfusion-web',
    });
    if (payload.typ !== 'refresh' || !payload.sid || !payload.sub) throw new Error('Invalid token purpose');
    return payload;
  } catch (error) {
    throw new AuthError(401, 'INVALID_REFRESH_TOKEN', 'Sign in again to continue.');
  }
}

async function rotateRefreshToken(token, request) {
  const payload = verifyRefreshToken(token);
  const session = await Session.findById(payload.sid).select('+refreshTokenHash');
  if (!session || String(session.user) !== payload.sub || session.expiresAt <= new Date()) {
    throw new AuthError(401, 'INVALID_REFRESH_TOKEN', 'Sign in again to continue.');
  }

  const oldHash = digest(token);
  if (!equalHash(session.refreshTokenHash, oldHash) || session.revokedAt) {
    await Session.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AuthError(401, 'REFRESH_TOKEN_REUSE', 'Session expired. Sign in again.');
  }

  const user = await User.findById(session.user);
  if (!user || user.status !== 'active' || (user.role !== 'ADMIN' && !user.emailVerifiedAt)) {
    await Session.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AuthError(401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable.');
  }
  if (user.role === 'SELLER') {
    const profile = await SellerProfile.findOne({ user: user._id }).select('approvalStatus');
    if (!profile || !['approved', 'pending_reapproval'].includes(profile.approvalStatus)) {
      await Session.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
      throw new AuthError(401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable.');
    }
  }

  const nextToken = signRefresh(user, session._id, session.expiresAt);
  const nextHash = digest(nextToken);
  const rotated = await Session.findOneAndUpdate(
    { _id: session._id, refreshTokenHash: oldHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { refreshTokenHash: nextHash, userAgent: String(request.get('user-agent') || '').slice(0, 500), ipAddress: String(request.ip || '').slice(0, 64) } },
    { new: true },
  );
  if (!rotated) {
    await Session.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AuthError(401, 'REFRESH_TOKEN_REUSE', 'Session expired. Sign in again.');
  }

  return createAuthBundle(user, rotated, nextToken);
}

async function logout({ refreshToken, accessToken }) {
  for (const [token, secret] of [
    [refreshToken, getEnv().refreshSecret],
    [accessToken, getEnv().accessSecret],
  ]) {
    if (!token) continue;
    try {
      const payload = jwt.verify(token, secret, { issuer: 'trendfusion-api', audience: 'trendfusion-web' });
      if (payload.sid) {
        await Session.updateOne({ _id: payload.sid, user: payload.sub, revokedAt: null }, { $set: { revokedAt: new Date() } });
      }
      break;
    } catch (error) {
      // Try the other cookie if this token is already expired or invalid.
    }
  }
  return { message: 'Signed out.' };
}

module.exports = {
  registerUser,
  registerSeller,
  resendVerification,
  verifyEmail,
  loginUser,
  loginSeller,
  loginAdmin,
  loginAny,
  requestPasswordReset,
  resetPassword,
  rotateRefreshToken,
  logout,
  publicUser,
};
