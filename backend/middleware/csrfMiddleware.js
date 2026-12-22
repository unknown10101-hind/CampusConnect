const ApiError = require('../utils/apiError');
const { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, parseCookies } = require('../utils/cookies');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit cookie CSRF protection for browser requests using HttpOnly cookie auth.
 * Exempts pre-session auth endpoints (/auth/login, /auth/register) and Bearer-only API clients.
 */
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const path = req.originalUrl || req.url || '';
  if (path.startsWith('/api/auth/login') || path.startsWith('/api/auth/register')) {
    return next();
  }

  const cookies = parseCookies(req.headers.cookie);
  const hasAuthCookie = Boolean(cookies[AUTH_COOKIE_NAME]);
  const hasBearerHeader = Boolean(
    req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
  );

  // Enforce CSRF whenever cookie-based auth is present (or no bearer token is used)
  if (hasAuthCookie || !hasBearerHeader) {
    const cookieCsrf = cookies[CSRF_COOKIE_NAME];
    const headerCsrf = req.headers['x-csrf-token'];

    if (hasAuthCookie && (!cookieCsrf || !headerCsrf || cookieCsrf !== headerCsrf)) {
      return next(new ApiError(403, 'Invalid or missing CSRF token.'));
    }
  }

  return next();
}

module.exports = {
  verifyCsrf,
};
