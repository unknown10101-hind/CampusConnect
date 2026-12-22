const Comment = require('../models/Comment');
const Report = require('../models/Report');
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const { assertObjectId, validateCommentInput } = require('../utils/validators');
const { recordActivity } = require('../services/activityLogService');
const { createNotification } = require('../services/notificationService');

async function resolveMentionedUsers(mentions, authorId) {
  if (!Array.isArray(mentions) || mentions.length === 0) return [];
  const allUsers = await User.find({ accountStatus: 'Active' }, 'name email').lean();
  const matched = [];
  const seen = new Set();

  for (const rawHandle of mentions) {
    const handle = rawHandle.toLowerCase();
    for (const u of allUsers) {
      if (String(u._id) === String(authorId)) continue;
      const emailPrefix = String(u.email || '').split('@')[0].toLowerCase();
      const firstName = String(u.name || '').trim().split(/\s+/)[0]?.toLowerCase() || '';
      const compactName = String(u.name || '').toLowerCase().replace(/\s+/g, '');
      const dotName = String(u.name || '').toLowerCase().replace(/\s+/g, '.');

      if (
        handle === emailPrefix ||
        handle === firstName ||
        handle === compactName ||
        handle === dotName
      ) {
        const idStr = String(u._id);
        if (!seen.has(idStr)) {
          seen.add(idStr);
          matched.push(u);
        }
      }
    }
  }
  return matched;
}

async function createComment(req, res, next) {
  try {
    validateCommentInput(req.body);

    const report = await Report.findById(req.body.reportId);
    if (!report) {
      throw new ApiError(404, 'Report not found.');
    }

    const content = req.body.content.trim();
    const mentions = [
      ...new Set((content.match(/@([a-zA-Z0-9_.-]+)/g) || []).map((m) => m.slice(1))),
    ];
    const suspicious = /telegram|whatsapp|venmo|cashapp|http|pay\s+fee/i.test(content);

    const comment = await Comment.create({
      reportId: report._id,
      userId: req.user._id,
      content,
      mentions,
      status: suspicious ? 'Flagged' : 'Approved',
      flagReason: suspicious ? 'Flagged by keyword safety filter' : '',
    });

    await comment.populate('userId', 'name role');

    const notifiedIds = new Set();

    if (!suspicious && report.reporterId.toString() !== req.user._id.toString()) {
      notifiedIds.add(report.reporterId.toString());
      await createNotification({
        recipientId: report.reporterId,
        type: 'comment',
        title: 'New Comment on Your Report',
        message: `${req.user.name} commented on "${report.itemName}".`,
        relatedReportId: report._id,
      });
    }

    if (!suspicious && mentions.length > 0) {
      const mentionedUsers = await resolveMentionedUsers(mentions, req.user._id);
      for (const mentionedUser of mentionedUsers) {
        const uid = String(mentionedUser._id);
        if (!notifiedIds.has(uid)) {
          notifiedIds.add(uid);
          await createNotification({
            recipientId: mentionedUser._id,
            type: 'mention',
            title: `${req.user.name} mentioned you`,
            message: `You were mentioned in a comment on "${report.itemName}": "${content.slice(0, 80)}"`,
            relatedReportId: report._id,
          });
        }
      }
    }

    await recordActivity({
      userId: req.user._id,
      action: suspicious ? 'Posted comment (auto-flagged)' : 'Posted comment',
      entityType: 'Comment',
      entityId: comment._id,
      details: { reportId: report._id, mentions },
      severity: suspicious ? 'Warning' : 'Info',
    });

    res.status(201).json({
      success: true,
      comment,
    });
  } catch (err) {
    next(err);
  }
}

async function getCommentsByReport(req, res, next) {
  try {
    assertObjectId(req.params.reportId, 'reportId');

    const comments = await Comment.find({
      reportId: req.params.reportId,
      status: { $ne: 'Removed' },
    })
      .populate('userId', 'name role')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      comments,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'comment ID');

    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      throw new ApiError(404, 'Comment not found.');
    }

    const isAuthor = comment.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isAuthor && !isAdmin) {
      throw new ApiError(403, 'You can only delete your own comments.');
    }

    await Comment.deleteOne({ _id: comment._id });

    await recordActivity({
      userId: req.user._id,
      action: 'Deleted comment',
      entityType: 'Comment',
      entityId: comment._id,
      severity: 'Warning',
    });

    res.json({
      success: true,
      message: 'Comment deleted.',
    });
  } catch (err) {
    next(err);
  }
}

async function reportComment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'comment ID');
    const reason = String(req.body.reason || 'Reported by campus user').trim();

    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      {
        status: 'Flagged',
        flagReason: reason,
      },
      { new: true }
    ).populate('userId', 'name role');

    if (!comment) {
      throw new ApiError(404, 'Comment not found.');
    }

    await recordActivity({
      userId: req.user._id,
      action: 'Reported comment for moderation',
      entityType: 'Comment',
      entityId: comment._id,
      details: { reason },
      severity: 'Warning',
    });

    res.json({
      success: true,
      message: 'Comment reported for moderator review.',
      comment,
    });
  } catch (err) {
    next(err);
  }
}

async function moderateComment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'comment ID');
    const { status, flagReason = '' } = req.body;

    if (!['Approved', 'Flagged', 'Removed'].includes(status)) {
      throw new ApiError(400, 'Invalid moderation status.');
    }

    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      {
        status,
        flagReason: status === 'Flagged' ? flagReason || 'Flagged by moderator' : '',
      },
      { new: true }
    )
      .populate('userId', 'name role')
      .populate('reportId', 'itemName');

    if (!comment) {
      throw new ApiError(404, 'Comment not found.');
    }

    await recordActivity({
      userId: req.user._id,
      action: `Moderated comment (${status})`,
      entityType: 'Comment',
      entityId: comment._id,
      severity: status === 'Removed' ? 'Critical' : 'Info',
    });

    res.json({
      success: true,
      comment,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createComment,
  getCommentsByReport,
  deleteComment,
  reportComment,
  moderateComment,
};
