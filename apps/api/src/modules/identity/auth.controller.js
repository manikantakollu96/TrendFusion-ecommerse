const service = require('./auth.service');
const { AuthError } = require('./auth.errors');
const { setAuthCookies, clearAuthCookies, REFRESH_COOKIE, ACCESS_COOKIE } = require('./auth.cookies');
const { sendSuccess } = require('../../utils/api-response');
const { asyncHandler: endpoint } = require('../../utils/async-handler');

function setSessionResponse(res, session) {
  const { accessToken, refreshToken, accessMaxAge, refreshMaxAge, ...body } = session;
  setAuthCookies(res, { accessToken, refreshToken, accessMaxAge, refreshMaxAge });
  return body;
}

const registerUser = endpoint(async (req, res) => sendSuccess(res, await service.registerUser(req.validatedBody), 201));
const registerSeller = endpoint(async (req, res) => sendSuccess(res, await service.registerSeller(req.validatedBody), 201));
const verifyEmail = endpoint(async (req, res) => sendSuccess(res, await service.verifyEmail(req.validatedBody)));
const resendVerification = endpoint(async (req, res) => sendSuccess(res, await service.resendVerification(req.validatedBody.email)));
const loginUser = endpoint(async (req, res) => sendSuccess(res, setSessionResponse(res, await service.loginUser(req.validatedBody, req))));
const loginSeller = endpoint(async (req, res) => sendSuccess(res, setSessionResponse(res, await service.loginSeller(req.validatedBody, req))));
const loginAdmin = endpoint(async (req, res) => sendSuccess(res, setSessionResponse(res, await service.loginAdmin(req.validatedBody, req))));
const loginAny = endpoint(async (req, res) => sendSuccess(res, setSessionResponse(res, await service.loginAny(req.validatedBody, req))));
const forgotPassword = endpoint(async (req, res) => sendSuccess(res, await service.requestPasswordReset(req.validatedBody.email)));
const resetPassword = endpoint(async (req, res) => sendSuccess(res, await service.resetPassword(req.validatedBody)));

const refresh = endpoint(async (req, res) => {
  const token = req.cookies && req.cookies[REFRESH_COOKIE];
  if (!token) throw new AuthError(401, 'REFRESH_TOKEN_REQUIRED', 'Sign in again to continue.');
  return sendSuccess(res, setSessionResponse(res, await service.rotateRefreshToken(token, req)));
});

const logout = endpoint(async (req, res) => {
  await service.logout({
    refreshToken: req.cookies && req.cookies[REFRESH_COOKIE],
    accessToken: req.cookies && req.cookies[ACCESS_COOKIE],
  });
  clearAuthCookies(res);
  return sendSuccess(res, { message: 'Signed out.' });
});

const me = endpoint(async (req, res) => sendSuccess(res, { user: req.auth ? service.publicUser(req.auth.user) : null }));

module.exports = {
  registerUser,
  registerSeller,
  verifyEmail,
  resendVerification,
  loginUser,
  loginSeller,
  loginAdmin,
  loginAny,
  forgotPassword,
  resetPassword,
  refresh,
  logout,
  me,
};
