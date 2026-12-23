const crypto = require('crypto');

const AUTH_COOKIE_NAME = 'cc_token';
const CSRF_COOKIE_NAME = 'cc_csrf';

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

function getCookieOptions(httpOnly) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly,
    // Cross-domain Vercel <-> Render requires SameSite=None + Secure in production
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  };
}

function setAuthCookies(res, jwtToken) {
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  const csrfToken = generateCsrfToken();

  res.cookie(AUTH_COOKIE_NAME, jwtToken, {
    ...getCookieOptions(true),
    maxAge: maxAgeMs,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...getCookieOptions(false),
    maxAge: maxAgeMs,
  });

  return csrfToken;
}

function clearAuthCookies(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions(true));
  res.clearCookie(CSRF_COOKIE_NAME, getCookieOptions(false));
}

module.exports = {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  parseCookies,
  generateCsrfToken,
  getCookieOptions,
  setAuthCookies,
  clearAuthCookies,
};
