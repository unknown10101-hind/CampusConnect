const Report = require('../models/Report');
const Match = require('../models/Match');
const Claim = require('../models/Claim');
const Comment = require('../models/Comment');
const ApiError = require('../utils/apiError');
const { assertObjectId, validateReportInput } = require('../utils/validators');
const { uploadImageBuffer, deleteImageByPublicId } = require('../services/cloudinaryService');
const { recordActivity } = require('../services/activityLogService');
const { createNotification } = require('../services/notificationService');
const { processReportMatching } = require('../services/matchingService');

const EDITABLE_BY_USER_STATUSES = new Set(['Open', 'Flagged']);

function sanitizeReportForViewer(reportDoc, viewer) {
  const rawReporter = reportDoc.reporterId;
  const report = reportDoc.toObject ? reportDoc.toObject() : { ...reportDoc };
  const reporter =
    rawReporter && typeof rawReporter === 'object' && rawReporter.name
      ? rawReporter
      : report.reporterId;
  const reporterIdStr =
    reporter && typeof reporter === 'object' ? String(reporter._id) : String(reporter || '');
  const isOwnerOrAdmin =
    Boolean(viewer) &&
    (viewer.role === 'admin' || String(viewer._id) === reporterIdStr);

  if (reporter && typeof reporter === 'object') {
    report.reporterId = isOwnerOrAdmin
      ? reporter
      : {
          _id: reporter._id,
          name: reporter.name,
          department: reporter.department || '',
        };
  }
  return report;
}

async function createReportByType(req, res, next, reportType) {
  try {
    validateReportInput(req.body);

    let imageUrl = '';
    let imagePublicId = '';

    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer, 'campusconnect/reports');
      imageUrl = uploaded.imageUrl;
      imagePublicId = uploaded.imagePublicId;
    }

    const report = await Report.create({
      reporterId: req.user._id,
      itemName: req.body.itemName.trim(),
      category: req.body.category.trim(),
      description: req.body.description.trim(),
      reportType,
      location: req.body.location.trim(),
      date: req.body.date.trim(),
      approximateTime: req.body.approximateTime.trim(),
      imageUrl,
      imagePublicId,
      status: 'Open',
      aiProcessingStatus: 'Queued',
    });

    await report.populate('reporterId', 'name email studentId department');

    // Run AI embedding & matching asynchronously so report submission never times out during cold model load
    setImmediate(() => {
      processReportMatching(report._id).catch((err) => {
        console.error(`[AI] Background matching failed for report ${report._id}:`, err.message);
      });
    });

    await recordActivity({
      userId: req.user._id,
      action: `Created ${reportType} report`,
      entityType: 'Report',
      entityId: report._id,
      details: { itemName: report.itemName, category: report.category },
      severity: 'Info',
    });

    res.status(201).json({
      success: true,
      report,
    });
  } catch (err) {
    next(err);
  }
}

function createLostReport(req, res, next) {
  return createReportByType(req, res, next, 'lost');
}

function createFoundReport(req, res, next) {
  return createReportByType(req, res, next, 'found');
}

async function getReports(req, res, next) {
  try {
    const {
      reportType,
      type,
      category,
      location,
      status,
      date,
      q,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};
    const effectiveType = reportType || type;
    if (effectiveType && effectiveType !== 'all') filter.reportType = effectiveType;
    if (category && category !== 'all') filter.category = category;
    if (location && location !== 'all') filter.location = location;
    if (status && status !== 'all') filter.status = status;
    if (date) filter.date = date;

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { itemName: regex },
        { description: regex },
        { location: regex },
        { category: regex },
      ];
    }

    const sortSpec =
      sort === 'oldest'
        ? { createdAt: 1 }
        : sort === 'views'
        ? { views: -1, createdAt: -1 }
        : { createdAt: -1 };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 12));

    const [rawReports, total] = await Promise.all([
      Report.find(filter)
        .populate('reporterId', 'name email studentId department')
        .sort(sortSpec)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Report.countDocuments(filter),
    ]);

    const reports = rawReports.map((r) => sanitizeReportForViewer(r, req.user));

    res.json({
      success: true,
      reports,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (err) {
    next(err);
  }
}

async function getMyReports(req, res, next) {
  try {
    const { type } = req.query;
    const filter = { reporterId: req.user._id };
    if (type && (type === 'lost' || type === 'found')) {
      filter.reportType = type;
    }

    const reports = await Report.find(filter)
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

async function getReportById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'report ID');

    const reportDoc = await Report.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    ).populate('reporterId', 'name email studentId department');

    if (!reportDoc) {
      throw new ApiError(404, 'Report not found.');
    }

    const [matches, comments] = await Promise.all([
      Match.find({
        $or: [{ lostReportId: reportDoc._id }, { foundReportId: reportDoc._id }],
      })
        .populate('lostReportId', 'itemName location reportType status imageUrl')
        .populate('foundReportId', 'itemName location reportType status imageUrl'),
      Comment.find({ reportId: reportDoc._id, status: { $ne: 'Removed' } })
        .populate('userId', 'name role')
        .sort({ createdAt: -1 }),
    ]);

    res.json({
      success: true,
      report: sanitizeReportForViewer(reportDoc, req.user),
      matches,
      comments,
    });
  } catch (err) {
    next(err);
  }
}

async function updateReport(req, res, next) {
  try {
    assertObjectId(req.params.id, 'report ID');
    validateReportInput(req.body, true);

    const report = await Report.findById(req.params.id);
    if (!report) {
      throw new ApiError(404, 'Report not found.');
    }

    const isOwner = report.reporterId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw new ApiError(403, 'You can only edit your own reports.');
    }

    const isStatusOnlyResolve =
      req.body.status !== undefined &&
      Object.keys(req.body).every((k) => k === 'status') &&
      ['Recovered', 'Closed'].includes(req.body.status);

    if (!isAdmin && !EDITABLE_BY_USER_STATUSES.has(report.status) && !isStatusOnlyResolve) {
      throw new ApiError(
        400,
        `Reports with status "${report.status}" cannot be edited directly.`
      );
    }

    const previousStatus = report.status;
    const editableFields = [
      'itemName',
      'category',
      'description',
      'location',
      'date',
      'approximateTime',
      'status',
    ];

    const textChanged =
      (req.body.description !== undefined && req.body.description.trim() !== report.description) ||
      (req.body.itemName !== undefined && req.body.itemName.trim() !== report.itemName) ||
      (req.body.category !== undefined && req.body.category.trim() !== report.category);

    for (const field of editableFields) {
      if (req.body[field] !== undefined) {
        if (field === 'status' && !isAdmin && !['Open', 'Recovered', 'Closed'].includes(req.body[field])) {
          throw new ApiError(403, 'Only administrators can assign that report status.');
        }
        report[field] = String(req.body[field]).trim();
      }
    }

    if (textChanged) {
      report.textEmbedding = [];
      report.embeddingVersion = '';
      report.aiProcessingStatus = 'Queued';
    }

    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer, 'campusconnect/reports');
      if (report.imagePublicId) {
        await deleteImageByPublicId(report.imagePublicId).catch(() => {});
      }
      report.imageUrl = uploaded.imageUrl;
      report.imagePublicId = uploaded.imagePublicId;
      report.imageEmbedding = [];
      report.aiProcessingStatus = 'Queued';
    }

    await report.save();
    if (textChanged || req.file) {
      setImmediate(() => {
        processReportMatching(report._id).catch((err) => {
          console.error(`[AI] Background re-matching failed for report ${report._id}:`, err.message);
        });
      });
    }
    await report.populate('reporterId', 'name email studentId department');

    if (report.status !== previousStatus) {
      if (report.reporterId._id.toString() !== req.user._id.toString()) {
        await createNotification({
          recipientId: report.reporterId._id,
          type: 'report_status',
          title: 'Report Status Updated',
          message: `Your ${report.reportType} report "${report.itemName}" is now "${report.status}".`,
          relatedReportId: report._id,
        });
      }

      const activeClaims = await Claim.find({
        reportId: report._id,
        status: { $in: ['Pending', 'Under Review', 'Approved'] },
      });
      for (const c of activeClaims) {
        if (c.claimantId.toString() !== req.user._id.toString()) {
          await createNotification({
            recipientId: c.claimantId,
            type: 'report_status',
            title: 'Claimed Item Status Changed',
            message: `Report "${report.itemName}" changed status to "${report.status}".`,
            relatedReportId: report._id,
          });
        }
      }
    }

    await recordActivity({
      userId: req.user._id,
      action: `Updated report (${report.status})`,
      entityType: 'Report',
      entityId: report._id,
      details: { itemName: report.itemName },
      severity: 'Info',
    });

    res.json({
      success: true,
      report,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteReport(req, res, next) {
  try {
    assertObjectId(req.params.id, 'report ID');

    const report = await Report.findById(req.params.id);
    if (!report) {
      throw new ApiError(404, 'Report not found.');
    }

    const isOwner = report.reporterId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw new ApiError(403, 'You can only delete your own reports.');
    }

    if (!isAdmin && !EDITABLE_BY_USER_STATUSES.has(report.status)) {
      throw new ApiError(
        400,
        `Reports with status "${report.status}" cannot be deleted. Contact Campus Safety if assistance is needed.`
      );
    }

    if (report.imagePublicId) {
      await deleteImageByPublicId(report.imagePublicId).catch(() => {});
    }

    await Promise.all([
      Report.deleteOne({ _id: report._id }),
      Match.deleteMany({ $or: [{ lostReportId: report._id }, { foundReportId: report._id }] }),
      Comment.deleteMany({ reportId: report._id }),
      Claim.deleteMany({ reportId: report._id }),
    ]);

    await recordActivity({
      userId: req.user._id,
      action: 'Deleted report',
      entityType: 'Report',
      entityId: report._id,
      details: { itemName: report.itemName },
      severity: 'Warning',
    });

    res.json({
      success: true,
      message: 'Report deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

async function flagReport(req, res, next) {
  try {
    assertObjectId(req.params.id, 'report ID');
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 5) {
      throw new ApiError(400, 'Please provide a brief reason (at least 5 characters) for reporting.');
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      throw new ApiError(404, 'Report not found.');
    }

    if (!report.flaggedBy) report.flaggedBy = [];
    const alreadyFlagged = report.flaggedBy.some(
      (uid) => uid.toString() === req.user._id.toString()
    );
    if (alreadyFlagged) {
      throw new ApiError(409, 'You have already flagged this report for review.');
    }

    report.flaggedBy.push(req.user._id);
    report.flagReason = reason;
    report.status = 'Flagged';
    await report.save();

    await recordActivity({
      userId: req.user._id,
      action: 'Flagged report for moderation',
      entityType: 'Report',
      entityId: report._id,
      details: { reason },
      severity: 'Warning',
    });

    res.json({
      success: true,
      message: 'Report flagged for moderator review.',
      report: sanitizeReportForViewer(report, req.user),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createLostReport,
  createFoundReport,
  getReports,
  getMyReports,
  getReportById,
  updateReport,
  deleteReport,
  flagReport,
};
