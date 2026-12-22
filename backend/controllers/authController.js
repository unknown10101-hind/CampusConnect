const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const { signToken } = require('../utils/jwt');
const { validateLoginInput, validateRegisterInput } = require('../utils/validators');
const { recordActivity } = require('../services/activityLogService');
const {
  CSRF_COOKIE_NAME,
  clearAuthCookies,
  generateCsrfToken,
  parseCookies,
  setAuthCookies,
} = require('../utils/cookies');

async function register(req, res, next) {
  try {
    validateRegisterInput(req.body);

    const normalizedEmail = req.body.email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);

    // Public registration is strictly locked to standard user role
    const user = await User.create({
      name: req.body.name.trim(),
      email: normalizedEmail,
      passwordHash,
      studentId: req.body.studentId ? String(req.body.studentId).trim() : '',
      department: req.body.department ? String(req.body.department).trim() : '',
      course: req.body.course ? String(req.body.course).trim() : '',
      semester: req.body.semester ? String(req.body.semester).trim() : '',
      phone: req.body.phone ? String(req.body.phone).trim() : '',
      role: 'user',
      accountStatus: 'Active',
    });

    const token = signToken(user);
    const csrfToken = setAuthCookies(res, token);

    await recordActivity({
      userId: user._id,
      action: 'Registered new campus account',
      entityType: 'User',
      entityId: user._id,
      details: { email: user.email },
      severity: 'Info',
    });

    res.status(201).json({
      success: true,
      token,
      csrfToken,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    validateLoginInput(req.body);

    const normalizedEmail = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    if (user.accountStatus === 'Suspended' || user.accountStatus === 'Deactivated') {
      throw new ApiError(
        403,
        `This account is ${user.accountStatus.toLowerCase()}. Contact Campus Safety.`
      );
    }

    const isMatch = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const token = signToken(user);
    const csrfToken = setAuthCookies(res, token);

    await recordActivity({
      userId: user._id,
      action: 'Signed in to CampusConnect',
      entityType: 'Auth',
      entityId: user._id,
      severity: 'Info',
    });

    res.json({
      success: true,
      token,
      csrfToken,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      await recordActivity({
        userId: req.user._id,
        action: 'Signed out',
        entityType: 'Auth',
        entityId: req.user._id,
        severity: 'Info',
      });
    }
    clearAuthCookies(res);
    res.json({
      success: true,
      message: 'Signed out successfully.',
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  let csrfToken = cookies[CSRF_COOKIE_NAME];
  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  res.json({
    success: true,
    csrfToken,
    user: req.user.toSafeJSON(),
  });
}

function getCsrfToken(req, res) {
  const csrfToken = generateCsrfToken();
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ success: true, csrfToken });
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  getCsrfToken,
};
