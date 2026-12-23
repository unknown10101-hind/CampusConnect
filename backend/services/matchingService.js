const Report = require('../models/Report');
const Match = require('../models/Match');
const matchingConfig = require('../config/matchingConfig');
const embeddingService = require('./embeddingService');
const clipService = require('./clipService');
const scoringService = require('./scoringService');
const { createNotification } = require('./notificationService');
const { recordActivity } = require('./activityLogService');

/**
 * Finds opposite-type candidate reports for AI comparison.
 * Never compares lost vs lost or found vs found.
 */
async function findOppositeCandidates(sourceReport) {
  const oppositeType = sourceReport.reportType === 'lost' ? 'found' : 'lost';
  const candidates = await Report.find({
    reportType: oppositeType,
    status: { $in: ['Open', 'Matched', 'Claim Pending'] },
  })
    .sort({ createdAt: -1 })
    .limit(matchingConfig.maxCandidatesPerReport * 2);

  // Filter out own reports and strong category contradictions first, keeping same-category first
  const filtered = candidates.filter((cand) => {
    if (String(cand._id) === String(sourceReport._id)) return false;
    if (String(cand.reporterId) === String(sourceReport.reporterId)) return false;
    return !scoringService.isCategoryContradiction(
      sourceReport.category,
      cand.category,
      sourceReport.itemName,
      cand.itemName
    );
  });

  filtered.sort((a, b) => {
    const aSameCat = a.category === sourceReport.category ? 1 : 0;
    const bSameCat = b.category === sourceReport.category ? 1 : 0;
    if (aSameCat !== bSameCat) return bSameCat - aSameCat;
    const aSameLoc = a.location === sourceReport.location ? 1 : 0;
    const bSameLoc = b.location === sourceReport.location ? 1 : 0;
    return bSameLoc - aSameLoc;
  });

  return filtered.slice(0, matchingConfig.maxCandidatesPerReport);
}

/**
 * Generates/reuses text embeddings in batch for source report + candidates.
 * Lazily regenerates any outdated embeddings (e.g. legacy Ollama vectors) so
 * existing reports are preserved and never compared across model versions.
 */
async function ensureBatchTextEmbeddings(sourceReport, candidates) {
  const missingReports = [];
  const missingTexts = [];

  if (!embeddingService.isReportEmbeddingCurrent(sourceReport)) {
    missingReports.push(sourceReport);
    missingTexts.push(embeddingService.buildReportTextForEmbedding(sourceReport));
  }

  for (const cand of candidates) {
    if (!embeddingService.isReportEmbeddingCurrent(cand)) {
      missingReports.push(cand);
      missingTexts.push(embeddingService.buildReportTextForEmbedding(cand));
    }
  }

  if (missingTexts.length > 0) {
    const vectors = await embeddingService.generateEmbeddings(missingTexts);
    for (let i = 0; i < missingReports.length; i += 1) {
      missingReports[i].textEmbedding = vectors[i];
      missingReports[i].embeddingVersion = embeddingService.CURRENT_EMBEDDING_VERSION;
      await missingReports[i].save();
    }
  }
}

/**
 * Executes the full AI matching workflow for a newly created or updated report.
 * Never throws out of control or invents fake scores when AI providers are unavailable.
 */
async function processReportMatching(reportOrId) {
  const report =
    typeof reportOrId === 'string' || !reportOrId.save
      ? await Report.findById(reportOrId)
      : reportOrId;

  if (!report) return { status: 'not_found', matchesCreated: 0 };

  try {
    // Step 1: Ensure source report embedding is generated and stored
    await embeddingService.ensureReportEmbedding(report);
    report.aiProcessingStatus = 'Completed';
    report.aiError = '';
    await report.save();
  } catch (err) {
    report.aiProcessingStatus = 'Failed';
    report.aiError = err.message || 'Embedding provider unavailable';
    await report.save();
    return {
      status: 'failed',
      error: report.aiError,
      matchesCreated: 0,
    };
  }

  // Step 2: Find opposite-type candidate reports
  const candidates = await findOppositeCandidates(report);
  if (candidates.length === 0) {
    return { status: 'completed', matchesCreated: 0 };
  }

  // Step 3: Batch-generate missing candidate embeddings
  try {
    await ensureBatchTextEmbeddings(report, candidates);
  } catch (err) {
    report.aiProcessingStatus = 'Failed';
    report.aiError = err.message || 'Candidate embedding batch failed';
    await report.save();
    return {
      status: 'failed',
      error: report.aiError,
      matchesCreated: 0,
    };
  }

  let matchesCreated = 0;
  let highestScore = 0;

  for (const candidate of candidates) {
    const lostReport = report.reportType === 'lost' ? report : candidate;
    const foundReport = report.reportType === 'found' ? report : candidate;

    // Never compare embeddings from different model versions
    if (
      !embeddingService.isReportEmbeddingCurrent(lostReport) ||
      !embeddingService.isReportEmbeddingCurrent(foundReport)
    ) {
      continue;
    }

    const descriptionSimilarity = embeddingService.cosineSimilarity(
      lostReport.textEmbedding,
      foundReport.textEmbedding
    );

    // Step 4: CLIP image similarity ONLY if BOTH reports have images; cross-modal if one has an image
    let imageSimilarity = null;
    let imageToTextSimilarity = null;

    if (lostReport.imageUrl && foundReport.imageUrl) {
      try {
        const [lostImgVec, foundImgVec] = await Promise.all([
          clipService.ensureReportImageEmbedding(lostReport),
          clipService.ensureReportImageEmbedding(foundReport),
        ]);
        if (lostImgVec && foundImgVec) {
          imageSimilarity = clipService.cosineSimilarity(lostImgVec, foundImgVec);
        }
        await Promise.all([lostReport.save(), foundReport.save()]);
      } catch {
        // If CLIP is unavailable or image download fails, skip image comparison safely without failing text matching
        imageSimilarity = null;
      }
    } else if (foundReport.imageUrl && !lostReport.imageUrl) {
      try {
        imageToTextSimilarity = await clipService.compareImageToText(
          foundReport.imageUrl,
          `${lostReport.itemName}. ${lostReport.description}`
        );
      } catch {
        imageToTextSimilarity = null;
      }
    } else if (lostReport.imageUrl && !foundReport.imageUrl) {
      try {
        imageToTextSimilarity = await clipService.compareImageToText(
          lostReport.imageUrl,
          `${foundReport.itemName}. ${foundReport.description}`
        );
      } catch {
        imageToTextSimilarity = null;
      }
    }

    // Step 5: Score pair via configurable scoringService
    const scored = scoringService.scoreCandidatePair({
      lostReport,
      foundReport,
      descriptionSimilarity,
      imageSimilarity,
      imageToTextSimilarity,
    });

    if (scored.finalRankingScore < matchingConfig.minSaveScore) {
      continue;
    }

    const matchStatus =
      scored.finalRankingScore === matchingConfig.rankingRules.imageMatchAndDescLow
        ? 'Pending Review'
        : 'Suggested';

    const existing = await Match.findOne({
      lostReportId: lostReport._id,
      foundReportId: foundReport._id,
    });

    if (existing) {
      // Preserve admin review decisions if already reviewed
      if (!['Relevant', 'Irrelevant', 'Confirmed', 'Dismissed'].includes(existing.status)) {
        existing.descriptionSimilarity = scored.descriptionSimilarity;
        existing.imageSimilarity = scored.imageSimilarity;
        existing.locationCompatibility = scored.locationCompatibility;
        existing.dateTimeCompatibility = scored.dateTimeCompatibility;
        existing.categoryCompatibility = scored.categoryCompatibility;
        existing.finalRankingScore = scored.finalRankingScore;
        existing.matchingDetails = scored.matchingDetails;
        existing.status = matchStatus;
        await existing.save();
      }
    } else {
      const createdMatch = await Match.create({
        lostReportId: lostReport._id,
        foundReportId: foundReport._id,
        descriptionSimilarity: scored.descriptionSimilarity,
        imageSimilarity: scored.imageSimilarity,
        locationCompatibility: scored.locationCompatibility,
        dateTimeCompatibility: scored.dateTimeCompatibility,
        categoryCompatibility: scored.categoryCompatibility,
        finalRankingScore: scored.finalRankingScore,
        matchingDetails: scored.matchingDetails,
        status: matchStatus,
      });

      matchesCreated += 1;
      highestScore = Math.max(highestScore, scored.finalRankingScore);

      // Notify the lost report owner (AI never confirms ownership or marks Recovered)
      await createNotification({
        recipientId: lostReport.reporterId,
        type: 'match',
        title: `Possible Match Found (${scored.finalRankingScore}% Match)`,
        message: `Your lost item "${lostReport.itemName}" may match "${foundReport.itemName}" found at ${foundReport.location}.`,
        relatedReportId: foundReport._id,
        relatedMatchId: createdMatch._id,
      });

      if (lostReport.status === 'Open') {
        lostReport.status = 'Matched';
        await lostReport.save();
      }
    }
  }

  if (matchesCreated > 0) {
    await recordActivity({
      userId: report.reporterId,
      action: `AI Matching generated ${matchesCreated} match suggestion(s)`,
      entityType: 'Report',
      entityId: report._id,
      details: { highestScore },
      severity: 'Info',
    });
  }

  return {
    status: 'completed',
    matchesCreated,
    highestScore,
  };
}

/**
 * Safely retries Pending/Failed reports or scans open reports for new matches.
 */
async function retryPendingAndScanReports() {
  const reportsToProcess = await Report.find({
    status: { $in: ['Open', 'Matched', 'Claim Pending'] },
  })
    .sort({ createdAt: -1 })
    .limit(50);

  let processed = 0;
  let matchesCreated = 0;
  let failed = 0;

  for (const rep of reportsToProcess) {
    const res = await processReportMatching(rep);
    processed += 1;
    if (res.status === 'failed') failed += 1;
    matchesCreated += res.matchesCreated || 0;
  }

  return { processed, matchesCreated, failed };
}

function getPipelineMetadata() {
  return {
    enabled: true,
    stage: 'active-transformers-js',
    embeddingProvider: process.env.TEXT_EMBEDDING_PROVIDER || 'transformers',
    embeddingModel: process.env.TEXT_EMBEDDING_MODEL || 'nomic-ai/nomic-embed-text-v1.5',
    embeddingVersion: embeddingService.CURRENT_EMBEDDING_VERSION,
    embeddingAdapter: embeddingService.getEmbeddingAdapter().name,
    clipModel: process.env.CLIP_MODEL || 'Xenova/clip-vit-base-patch32',
    clipAdapter: clipService.getClipAdapter().name,
  };
}

module.exports = {
  processReportMatching,
  retryPendingAndScanReports,
  findOppositeCandidates,
  getPipelineMetadata,
};
