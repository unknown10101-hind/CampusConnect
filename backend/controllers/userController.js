const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Report = require('../models/Report');
const Match = require('../models/Match');
const Claim = require('../models/Claim');
const Notification = require('../models/Notification');
const ApiError = require('../utils/apiError');
const { uploadImageBuffer } = require('../services/cloudinaryService');
const { recordActivity } = require('../services/activityLogService');

async function getProfile(req, res, next) {
  try {
    const [reportsCount, claimsCount] = await Promise.all([
      Report.countDocuments({ reporterId: req.user._id }),
      Claim.countDocuments({ claimantId: req.user._id }),
    ]);

    res.json({
      success: true,
      user: {
        ...req.user.toSafeJSON(),
        reportsCount,
        claimsCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const allowedFields = [
      'name',
      'studentId',
      'department',
      'course',
      'semester',
      'phone',
      'bio',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = String(req.body[field]).trim();
      }
    }

    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer, 'campusconnect/avatars');
      updates.profileImage = uploaded.imageUrl;
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    await recordActivity({
      userId: req.user._id,
      action: 'Updated profile details',
      entityType: 'User',
      entityId: req.user._id,
      severity: 'Info',
    });

    res.json({
      success: true,
      user: updated.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      throw new ApiError(
        400,
        'Current password and a new password of at least 6 characters are required.'
      );
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new ApiError(400, 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    await recordActivity({
      userId: user._id,
      action: 'Changed account password',
      entityType: 'User',
      entityId: user._id,
      severity: 'Info',
    });

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}

async function getUserDashboard(req, res, next) {
  try {
    const userReports = await Report.find({ reporterId: req.user._id }, '_id').lean();
    const userReportIds = userReports.map((r) => r._id);

    const [
      totalLost,
      totalFound,
      recoveredItems,
      possibleMatchesCount,
      recentLostRaw,
      recentFoundRaw,
      recentNotifications,
      suggestedMatches,
      recentReportsForChart,
    ] = await Promise.all([
      Report.countDocuments({ reportType: 'lost' }),
      Report.countDocuments({ reportType: 'found' }),
      Report.countDocuments({ status: 'Recovered' }),
      Match.countDocuments({ status: { $ne: 'Dismissed' } }),
      Report.find({ reportType: 'lost' })
        .populate('reporterId', 'name department')
        .sort({ createdAt: -1 })
        .limit(3),
      Report.find({ reportType: 'found' })
        .populate('reporterId', 'name department')
        .sort({ createdAt: -1 })
        .limit(3),
      Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(5),
      userReportIds.length > 0
        ? Match.find({
            status: { $ne: 'Dismissed' },
            $or: [
              { lostReportId: { $in: userReportIds } },
              { foundReportId: { $in: userReportIds } },
            ],
          })
            .populate('lostReportId', 'itemName location reportType status imageUrl')
            .populate('foundReportId', 'itemName location reportType status imageUrl')
            .sort({ finalRankingScore: -1, createdAt: -1 })
            .limit(4)
        : Promise.resolve([]),
      Report.find({}, 'createdAt').sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    for (const r of recentReportsForChart) {
      const d = new Date(r.createdAt);
      if (!Number.isNaN(d.getTime())) {
        dayCounts[days[d.getDay()]] += 1;
      }
    }
    const weeklyActivity = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({
      day,
      reports: dayCounts[day],
      matches: 0,
    }));

    const sanitizeSafe = (r) => {
      const obj = r.toObject ? r.toObject() : { ...r };
      if (obj.reporterId && typeof obj.reporterId === 'object') {
        const isOwner = String(obj.reporterId._id) === String(req.user._id);
        obj.reporterId = isOwner
          ? obj.reporterId
          : {
              _id: obj.reporterId._id,
              name: obj.reporterId.name,
              department: obj.reporterId.department || '',
            };
      }
      return obj;
    };

    res.json({
      success: true,
      stats: {
        totalLost,
        totalFound,
        possibleMatches: possibleMatchesCount,
        recoveredItems,
      },
      recentLost: recentLostRaw.map(sanitizeSafe),
      recentFound: recentFoundRaw.map(sanitizeSafe),
      recentNotifications,
      suggestedMatches,
      weeklyActivity,
    });
  } catch (err) {
    next(err);
  }
}

async function getMentionSuggestions(req, res, next) {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const users = await User.find({ accountStatus: 'Active' }, 'name email department').limit(50).lean();

    const suggestions = users
      .filter((u) => String(u._id) !== String(req.user._id))
      .map((u) => {
        const handle = String(u.email || '').split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '');
        return {
          id: String(u._id),
          name: u.name,
          handle,
          department: u.department || '',
        };
      })
      .filter(
        (u) =>
          !q || u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q)
      )
      .slice(0, 6);

    res.json({
      success: true,
      suggestions,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  getUserDashboard,
  getMentionSuggestions,
};
