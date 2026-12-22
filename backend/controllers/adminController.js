const User = require('../models/User');
const Report = require('../models/Report');
const Match = require('../models/Match');
const Claim = require('../models/Claim');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const ApiError = require('../utils/apiError');
const { assertObjectId } = require('../utils/validators');
const { recordActivity } = require('../services/activityLogService');
const { getPipelineMetadata, retryPendingAndScanReports } = require('../services/matchingService');
const { verifyEmbeddingEndpoint } = require('../services/embeddingService');

async function getDashboard(req, res, next) {
  try {
    const [
      totalUsers,
      totalReports,
      lostReports,
      foundReports,
      activeReports,
      pendingClaims,
      recoveredReports,
      totalMatches,
      recentLogs,
      allReports,
    ] = await Promise.all([
      User.countDocuments(),
      Report.countDocuments(),
      Report.countDocuments({ reportType: 'lost' }),
      Report.countDocuments({ reportType: 'found' }),
      Report.countDocuments({ status: { $in: ['Open', 'Matched', 'Claim Pending'] } }),
      Claim.countDocuments({
        status: { $in: ['Pending', 'Under Review', 'More Info Requested'] },
      }),
      Report.countDocuments({ status: 'Recovered' }),
      Match.countDocuments({ status: { $ne: 'Dismissed' } }),
      ActivityLog.find()
        .populate('userId', 'name email role')
        .sort({ createdAt: -1 })
        .limit(10),
      Report.find({}, 'reportType category status createdAt').lean(),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthBuckets = new Map();
    const categoryMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      monthBuckets.set(key, {
        month: monthNames[d.getMonth()],
        lost: 0,
        found: 0,
        recovered: 0,
      });
    }

    for (const r of allReports) {
      const created = new Date(r.createdAt);
      const key = `${created.getFullYear()}-${created.getMonth()}`;
      const bucket = monthBuckets.get(key);
      if (bucket) {
        if (r.reportType === 'lost') bucket.lost += 1;
        if (r.reportType === 'found') bucket.found += 1;
        if (r.status === 'Recovered') bucket.recovered += 1;
      }
      const cat = r.category || 'Other';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }

    const categoryDistribution = Array.from(categoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    const recoveryRate =
      totalReports > 0 ? Math.round((recoveredReports / totalReports) * 100) : 0;

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalReports,
        lostReports,
        foundReports,
        activeReports,
        pendingClaims,
        recoveredReports,
        totalMatches,
        recoveryRate,
      },
      monthlyChart: Array.from(monthBuckets.values()),
      categoryDistribution,
      recentLogs,
      aiPipeline: getPipelineMetadata(),
    });
  } catch (err) {
    next(err);
  }
}

async function getUsers(req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    const [reportCounts, claimCounts] = await Promise.all([
      Report.aggregate([{ $group: { _id: '$reporterId', count: { $sum: 1 } } }]),
      Claim.aggregate([{ $group: { _id: '$claimantId', count: { $sum: 1 } } }]),
    ]);

    const reportMap = new Map(reportCounts.map((r) => [String(r._id), r.count]));
    const claimMap = new Map(claimCounts.map((c) => [String(c._id), c.count]));

    const safeUsers = users.map((u) => ({
      ...u.toSafeJSON(),
      reportsCount: reportMap.get(u._id.toString()) || 0,
      claimsCount: claimMap.get(u._id.toString()) || 0,
    }));

    res.json({
      success: true,
      users: safeUsers,
    });
  } catch (err) {
    next(err);
  }
}

async function updateUserAccount(req, res, next) {
  try {
    assertObjectId(req.params.id, 'user ID');
    const { accountStatus, role } = req.body;

    const updates = {};
    if (accountStatus !== undefined) {
      if (!['Active', 'Suspended', 'Deactivated'].includes(accountStatus)) {
        throw new ApiError(400, 'Invalid accountStatus.');
      }
      updates.accountStatus = accountStatus;
    }
    if (role !== undefined) {
      if (!['user', 'admin'].includes(role)) {
        throw new ApiError(400, 'Invalid role.');
      }
      updates.role = role;
    }

    const updated = await User.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!updated) {
      throw new ApiError(404, 'User not found.');
    }

    await recordActivity({
      userId: req.user._id,
      action: updates.accountStatus
        ? `Changed user account status to ${updates.accountStatus}`
        : 'Updated user role',
      entityType: 'User',
      entityId: updated._id,
      details: updates,
      severity:
        updates.accountStatus === 'Suspended' || updates.accountStatus === 'Deactivated'
          ? 'Critical'
          : 'Info',
    });

    res.json({
      success: true,
      user: updated.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function getReports(req, res, next) {
  try {
    const reports = await Report.find()
      .populate('reporterId', 'name email studentId department')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      reports,
    });
  } catch (err) {
    next(err);
  }
}

async function getMatches(req, res, next) {
  try {
    const matches = await Match.find()
      .populate(
        'lostReportId',
        'itemName description category location reportType status imageUrl date approximateTime aiProcessingStatus'
      )
      .populate(
        'foundReportId',
        'itemName description category location reportType status imageUrl date approximateTime aiProcessingStatus'
      )
      .sort({ finalRankingScore: -1, createdAt: -1 });

    res.json({
      success: true,
      matches,
      aiPipeline: getPipelineMetadata(),
    });
  } catch (err) {
    next(err);
  }
}

async function updateMatchStatus(req, res, next) {
  try {
    assertObjectId(req.params.id, 'match ID');
    const { status } = req.body;

    if (
      !['Suggested', 'Pending Review', 'Relevant', 'Irrelevant', 'Confirmed', 'Dismissed'].includes(
        status
      )
    ) {
      throw new ApiError(400, 'Invalid match status.');
    }

    const match = await Match.findByIdAndUpdate(req.params.id, { status }, { new: true })
      .populate(
        'lostReportId',
        'itemName description category location reportType status imageUrl date approximateTime aiProcessingStatus'
      )
      .populate(
        'foundReportId',
        'itemName description category location reportType status imageUrl date approximateTime aiProcessingStatus'
      );

    if (!match) {
      throw new ApiError(404, 'Match not found.');
    }

    await recordActivity({
      userId: req.user._id,
      action: `Marked AI match as ${status}`,
      entityType: 'Match',
      entityId: match._id,
      severity: 'Info',
    });

    res.json({
      success: true,
      match,
    });
  } catch (err) {
    next(err);
  }
}

async function runAiMatchScan(req, res, next) {
  try {
    const summary = await retryPendingAndScanReports();

    await recordActivity({
      userId: req.user._id,
      action: `Executed AI matching scan (${summary.matchesCreated} new matches)`,
      entityType: 'Match',
      entityId: 'AI-Engine',
      details: summary,
      severity: summary.failed > 0 ? 'Warning' : 'Info',
    });

    res.json({
      success: true,
      ...summary,
    });
  } catch (err) {
    next(err);
  }
}

async function getAiHealth(req, res, next) {
  try {
    const embeddingHealth = await verifyEmbeddingEndpoint();
    res.json({
      success: true,
      embedding: embeddingHealth,
      pipeline: getPipelineMetadata(),
    });
  } catch (err) {
    next(err);
  }
}

async function getClaims(req, res, next) {
  try {
    const claims = await Claim.find()
      .populate('reportId', 'itemName reportType location status imageUrl')
      .populate('claimantId', 'name email studentId department')
      .populate('adminId', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      claims,
    });
  } catch (err) {
    next(err);
  }
}

async function getComments(req, res, next) {
  try {
    const comments = await Comment.find({ status: { $ne: 'Removed' } })
      .populate('userId', 'name email role')
      .populate('reportId', 'itemName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      comments,
    });
  } catch (err) {
    next(err);
  }
}

async function getLogs(req, res, next) {
  try {
    const { severity, q } = req.query;
    const filter = {};
    if (severity && severity !== 'all') {
      filter.severity = severity;
    }

    let logs = await ActivityLog.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(200);

    if (q && String(q).trim()) {
      const needle = String(q).trim().toLowerCase();
      logs = logs.filter((l) => {
        const hay = `${l.userId?.name || ''} ${l.action} ${l.entityType} ${l.entityId}`.toLowerCase();
        return hay.includes(needle);
      });
    }

    res.json({
      success: true,
      logs,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getUsers,
  updateUserAccount,
  getReports,
  getMatches,
  updateMatchStatus,
  runAiMatchScan,
  getAiHealth,
  getClaims,
  getComments,
  getLogs,
};
