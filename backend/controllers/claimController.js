const Claim = require('../models/Claim');
const Report = require('../models/Report');
const ApiError = require('../utils/apiError');
const { assertObjectId, validateClaimInput } = require('../utils/validators');
const { uploadImageBuffer } = require('../services/cloudinaryService');
const { recordActivity } = require('../services/activityLogService');
const { createNotification } = require('../services/notificationService');

const ALLOWED_CLAIM_STATUSES = [
  'Pending',
  'Under Review',
  'More Info Requested',
  'Approved',
  'Rejected',
  'Completed',
];

async function createClaim(req, res, next) {
  try {
    validateClaimInput(req.body);

    const report = await Report.findById(req.body.reportId);
    if (!report) {
      throw new ApiError(404, 'Target report not found.');
    }

    if (report.reportType !== 'found') {
      throw new ApiError(400, 'Claims can only be submitted on found item reports.');
    }

    if (report.reporterId.toString() === req.user._id.toString()) {
      throw new ApiError(400, 'You cannot submit a claim on a report you created.');
    }

    if (report.status === 'Recovered' || report.status === 'Closed') {
      throw new ApiError(400, 'This item has already been recovered or closed.');
    }

    const existing = await Claim.findOne({
      reportId: report._id,
      claimantId: req.user._id,
      status: { $in: ['Pending', 'Under Review', 'Approved', 'Completed'] },
    });

    if (existing) {
      throw new ApiError(409, 'You already have an active claim for this report.');
    }

    const proofImages = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadImageBuffer(file.buffer, 'campusconnect/claims');
        proofImages.push(uploaded);
      }
    }

    const verificationCode = `CC-VRF-${Math.floor(1000 + Math.random() * 9000)}`;

    const claim = await Claim.create({
      reportId: report._id,
      claimantId: req.user._id,
      explanation: req.body.explanation.trim(),
      identifyingDetails: req.body.identifyingDetails
        ? String(req.body.identifyingDetails).trim()
        : '',
      proofImages,
      status: 'Pending',
      verificationCode,
    });

    report.status = 'Claim Pending';
    await report.save();

    await claim.populate([
      { path: 'reportId', select: 'itemName reportType location status imageUrl' },
      { path: 'claimantId', select: 'name email studentId' },
    ]);

    await createNotification({
      recipientId: report.reporterId,
      type: 'claim',
      title: 'New Ownership Claim Submitted',
      message: `${req.user.name} submitted an ownership claim for "${report.itemName}".`,
      relatedReportId: report._id,
    });

    await createNotification({
      recipientId: req.user._id,
      type: 'claim',
      title: 'Claim Submitted for Verification',
      message: `Verification code ${verificationCode} generated for "${report.itemName}".`,
      relatedReportId: report._id,
    });

    await recordActivity({
      userId: req.user._id,
      action: 'Submitted ownership claim',
      entityType: 'Claim',
      entityId: claim._id,
      details: { reportId: report._id, verificationCode },
      severity: 'Info',
    });

    res.status(201).json({
      success: true,
      claim,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyClaims(req, res, next) {
  try {
    const claims = await Claim.find({ claimantId: req.user._id })
      .populate('reportId', 'itemName reportType location status imageUrl date')
      .populate('claimantId', 'name email studentId')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      claims,
    });
  } catch (err) {
    next(err);
  }
}

async function getClaimById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'claim ID');

    const claim = await Claim.findById(req.params.id)
      .populate('reportId', 'itemName reportType location status imageUrl reporterId')
      .populate('claimantId', 'name email studentId department')
      .populate('adminId', 'name email');

    if (!claim) {
      throw new ApiError(404, 'Claim not found.');
    }

    const isClaimant = claim.claimantId?._id?.toString() === req.user._id.toString();
    const isReportOwner = claim.reportId?.reporterId?.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isClaimant && !isReportOwner && !isAdmin) {
      throw new ApiError(403, 'Not authorized to view this claim.');
    }

    res.json({
      success: true,
      claim,
    });
  } catch (err) {
    next(err);
  }
}

async function reviewClaim(req, res, next) {
  try {
    assertObjectId(req.params.id, 'claim ID');
    const { status, adminNotes = '', handoverVerified } = req.body;

    if (!ALLOWED_CLAIM_STATUSES.includes(status)) {
      throw new ApiError(400, 'Invalid claim status.');
    }

    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      throw new ApiError(404, 'Claim not found.');
    }

    if (claim.claimantId.toString() === req.user._id.toString()) {
      throw new ApiError(403, 'Users cannot approve or review their own claims.');
    }

    claim.status = status;
    claim.adminId = req.user._id;
    claim.adminNotes = String(adminNotes).trim();
    const isHandoverConfirmed =
      handoverVerified !== undefined ? Boolean(handoverVerified) : status === 'Completed';
    claim.handoverVerified = isHandoverConfirmed;
    await claim.save();

    let reportDoc = null;
    if (claim.reportId) {
      // Only mark a report Recovered after physical handover has been verified
      const nextReportStatus = isHandoverConfirmed
        ? 'Recovered'
        : status === 'Rejected'
        ? 'Open'
        : ['Pending', 'Under Review', 'More Info Requested', 'Approved'].includes(status)
        ? 'Claim Pending'
        : undefined;

      if (nextReportStatus) {
        reportDoc = await Report.findByIdAndUpdate(
          claim.reportId,
          { status: nextReportStatus },
          { new: true }
        );
      } else {
        reportDoc = await Report.findById(claim.reportId);
      }
    }

    const actionText = isHandoverConfirmed
      ? `Confirmed physical handover & completed claim (${claim._id})`
      : `Updated claim status to ${status}`;

    await createNotification({
      recipientId: claim.claimantId,
      type: 'claim',
      title: isHandoverConfirmed ? 'Handover Verified — Item Recovered' : `Claim ${status}`,
      message:
        status === 'More Info Requested'
          ? `Admin requested more information for your claim (${claim.verificationCode}): ${
              claim.adminNotes || 'Please review details.'
            }`
          : isHandoverConfirmed
          ? `Physical handover confirmed for "${reportDoc?.itemName || 'item'}" (${
              claim.verificationCode
            }).`
          : `Your claim (${claim.verificationCode}) for "${
              reportDoc?.itemName || 'item'
            }" was marked ${status}.`,
      relatedReportId: reportDoc?._id || claim.reportId || null,
    });

    await recordActivity({
      userId: req.user._id,
      action: actionText,
      entityType: 'Claim',
      entityId: claim._id,
      details: { status, handoverVerified: isHandoverConfirmed, adminNotes: claim.adminNotes },
      severity: status === 'Rejected' ? 'Warning' : 'Success',
    });

    await claim.populate([
      { path: 'reportId', select: 'itemName reportType location status imageUrl' },
      { path: 'claimantId', select: 'name email studentId' },
      { path: 'adminId', select: 'name email' },
    ]);

    res.json({
      success: true,
      claim,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createClaim,
  getMyClaims,
  getClaimById,
  reviewClaim,
};
