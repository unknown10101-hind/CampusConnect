import { makeItemIllustration } from '../assets/logo';

export function mapUserFromApi(user) {
  if (!user) return null;
  return {
    id: user.id || user._id,
    name: user.name,
    email: user.email,
    studentId: user.studentId || '',
    department: user.department || '',
    course: user.course || '',
    semester: user.semester || '',
    phone: user.phone || '',
    bio: user.bio || '',
    profileImage: user.profileImage || '',
    role: user.role === 'admin' ? 'admin' : 'student',
    backendRole: user.role || 'user',
    status: user.accountStatus || user.status || 'Active',
    reportsCount: user.reportsCount ?? 0,
    claimsCount: user.claimsCount ?? 0,
    joinedAt: user.createdAt ? String(user.createdAt).slice(0, 10) : '',
  };
}

export function mapReportFromApi(report) {
  if (!report) return null;
  const reporter = report.reporterId && typeof report.reporterId === 'object' ? report.reporterId : null;
  const type = report.reportType || report.type || 'lost';

  return {
    id: report._id || report.id,
    type,
    reportType: type,
    itemName: report.itemName,
    category: report.category,
    description: report.description,
    location: report.location,
    date: report.date,
    time: report.approximateTime || report.time || '',
    status: report.status || 'Open',
    aiProcessingStatus: report.aiProcessingStatus || 'Pending',
    reporterId: reporter?._id || report.reporterId,
    reporterName: reporter?.name || report.reporterName || 'Campus Member',
    reporterDepartment: reporter?.department || '',
    reporterEmail: reporter?.email || report.reporterEmail || '',
    imageUrl:
      report.imageUrl ||
      makeItemIllustration(
        report.itemName,
        type === 'lost' ? '#4F46E5' : '#16A34A',
        type === 'lost' ? '#EEF2FF' : '#DCFCE7'
      ),
    imagePublicId: report.imagePublicId || '',
    createdAt: report.createdAt,
    views: report.views ?? 0,
    aiTags: report.aiTags || [],
  };
}

export function mapMatchFromApi(match) {
  if (!match) return null;
  const lostObj =
    match.lostReportId && typeof match.lostReportId === 'object' ? match.lostReportId : null;
  const foundObj =
    match.foundReportId && typeof match.foundReportId === 'object' ? match.foundReportId : null;

  const lostId = lostObj?._id || match.lostReportId;
  const foundId = foundObj?._id || match.foundReportId;

  const details = match.matchingDetails;
  const reasons = Array.isArray(details)
    ? details
    : Array.isArray(details?.reasons)
    ? details.reasons
    : [];

  return {
    id: match._id || match.id,
    lostReportId: lostId,
    foundReportId: foundId,
    lostReport: lostObj ? mapReportFromApi(lostObj) : null,
    foundReport: foundObj ? mapReportFromApi(foundObj) : null,
    descriptionSimilarity: match.descriptionSimilarity ?? 0,
    imageSimilarity:
      match.imageSimilarity === undefined ? null : match.imageSimilarity,
    locationCompatibility: match.locationCompatibility ?? 0,
    dateTimeCompatibility: match.dateTimeCompatibility ?? 0,
    categoryCompatibility: match.categoryCompatibility ?? 0,
    finalRankingScore: match.finalRankingScore ?? match.confidence ?? 0,
    confidence: match.finalRankingScore ?? match.confidence ?? 0,
    matchingDetails: details && !Array.isArray(details) ? details : { reasons },
    status: match.status || 'Suggested',
    reasons,
    createdAt: match.createdAt,
  };
}

export function mapClaimFromApi(claim) {
  if (!claim) return null;
  const reportObj = claim.reportId && typeof claim.reportId === 'object' ? claim.reportId : null;
  const claimantObj =
    claim.claimantId && typeof claim.claimantId === 'object' ? claim.claimantId : null;

  return {
    id: claim._id || claim.id,
    reportId: reportObj?._id || claim.reportId,
    itemName: reportObj?.itemName || claim.itemName || 'Campus Item',
    claimantId: claimantObj?._id || claim.claimantId,
    claimantName: claimantObj?.name || claim.claimantName || 'Campus Member',
    claimantEmail: claimantObj?.email || claim.claimantEmail || '',
    claimantStudentId: claimantObj?.studentId || '',
    claimantDepartment: claimantObj?.department || '',
    ownerNotes: claim.explanation || claim.ownerNotes || '',
    identifyingDetails: claim.identifyingDetails || '',
    proofImages: claim.proofImages || [],
    status: claim.status || 'Pending',
    adminNotes: claim.adminNotes || '',
    handoverVerified: Boolean(claim.handoverVerified),
    submittedAt: claim.createdAt || claim.submittedAt,
    verificationCode: claim.verificationCode || '',
  };
}

export function mapCommentFromApi(comment) {
  if (!comment) return null;
  const userObj = comment.userId && typeof comment.userId === 'object' ? comment.userId : null;
  const reportObj =
    comment.reportId && typeof comment.reportId === 'object' ? comment.reportId : null;

  return {
    id: comment._id || comment.id,
    reportId: reportObj?._id || comment.reportId,
    itemName: reportObj?.itemName || comment.itemName || 'Report',
    authorId: userObj?._id || comment.userId || comment.authorId,
    authorName: userObj?.name || comment.authorName || 'Campus Member',
    content: comment.content,
    mentions: comment.mentions || [],
    flagged: comment.status === 'Flagged' || Boolean(comment.flagged),
    flagReason: comment.flagReason || '',
    status: comment.status || 'Approved',
    createdAt: comment.createdAt,
  };
}

export function mapNotificationFromApi(n) {
  if (!n) return null;
  return {
    id: n._id || n.id,
    title: n.title,
    message: n.message,
    type: n.type || 'system',
    read: n.isRead ?? n.read ?? false,
    link: n.relatedReportId ? `/items/${n.relatedReportId}` : '/notifications',
    createdAt: n.createdAt,
  };
}

export function mapLogFromApi(log) {
  if (!log) return null;
  const userObj = log.userId && typeof log.userId === 'object' ? log.userId : null;
  return {
    id: log._id || log.id,
    actor: userObj?.name || log.actor || 'System',
    role: userObj?.role === 'admin' ? 'Admin' : userObj ? 'Student' : log.role || 'System',
    action: log.action,
    entityType: log.entityType || 'System',
    target: log.entityId ? `${log.entityType} (${log.entityId})` : log.entityType || log.target,
    severity: log.severity || 'Info',
    timestamp: log.createdAt || log.timestamp,
  };
}
