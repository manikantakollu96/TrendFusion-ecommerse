const { getEnv } = require('../../config/env');

const ACCESS_COOKIE = 'tf_access';
const REFRESH_COOKIE = 'tf_refresh';

function cookieOptions(maxAge) {
  const { cookie } = getEnv();
  return {
    httpOnly: true,
    secure: cookie.secure,
    sameSite: cookie.sameSite,
    domain: cookie.domain,
    path: '/',
    maxAge,
  };
}

function setAuthCookies(res, { accessToken, refreshToken, accessMaxAge, refreshMaxAge }) {
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(accessMaxAge));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(refreshMaxAge));
}

function clearAuthCookies(res) {
  const options = cookieOptions(0);
  delete options.maxAge;
  res.clearCookie(ACCESS_COOKIE, options);
  res.clearCookie(REFRESH_COOKIE, options);
}

module.exports = { ACCESS_COOKIE, REFRESH_COOKIE, setAuthCookies, clearAuthCookies };
