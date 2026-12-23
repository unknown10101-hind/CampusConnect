const User = require('../models/User');
const ApiError = require('../utils/apiError');
const { verifyToken } = require('../utils/jwt');
const { AUTH_COOKIE_NAME, parseCookies } = require('../utils/cookies');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[AUTH_COOKIE_NAME] || null;
    const token = bearerToken || cookieToken;

    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please sign in.'));
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.sub) {
      return next(new ApiError(401, 'Invalid authentication token payload.'));
    }
    const user = await User.findById(decoded.sub);

    if (!user) {
      return next(new ApiError(401, 'User account no longer exists.'));
    }

    if (user.accountStatus === 'Suspended' || user.accountStatus === 'Deactivated') {
      return next(
        new ApiError(403, `Your account is ${user.accountStatus.toLowerCase()}. Contact Campus Safety.`)
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Session expired. Please sign in again.'));
    }
    if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
      return next(new ApiError(401, 'Invalid authentication token.'));
    }
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new ApiError(403, 'Administrator privileges required.'));
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin,
};
