const matchingConfig = require('../config/matchingConfig');

function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function computeLocationCompatibility(locA = '', locB = '') {
  const a = String(locA).trim().toLowerCase();
  const b = String(locB).trim().toLowerCase();
  if (!a || !b) return 0;
  if (a === b) return 1;

  // Check building / zone prefix before em-dash or hyphen
  const zoneA = a.split(/[—-]/)[0].trim();
  const zoneB = b.split(/[—-]/)[0].trim();
  if (zoneA && zoneB && zoneA === zoneB) return 0.85;

  const overlap = jaccardSimilarity(tokenize(a), tokenize(b));
  return Number(Math.min(0.8, overlap).toFixed(4));
}

function parseDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const cleanTime = timeStr && /^\d{1,2}:\d{2}$/.test(timeStr.trim()) ? timeStr.trim() : '12:00';
  const dt = new Date(`${dateStr.trim()}T${cleanTime}:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function computeDateTimeCompatibility(dateA, timeA, dateB, timeB) {
  const dtA = parseDateTime(dateA, timeA);
  const dtB = parseDateTime(dateB, timeB);
  if (!dtA || !dtB) return 0.5;

  const diffHours = Math.abs(dtA.getTime() - dtB.getTime()) / 3600000;
  const { exactHours, sameDayHours, nearDaysHours, maxHours } = matchingConfig.dateTimeWindows;

  if (diffHours <= exactHours) return 1;
  if (diffHours <= sameDayHours) return 0.85;
  if (diffHours <= nearDaysHours) return 0.65;
  if (diffHours >= maxHours) return 0.1;

  const ratio = 1 - (diffHours - nearDaysHours) / (maxHours - nearDaysHours);
  return Number(Math.max(0.1, Math.min(0.65, 0.1 + ratio * 0.55)).toFixed(4));
}

function isCategoryContradiction(catA = '', catB = '', nameA = '', nameB = '') {
  if (catA && catB && catA !== catB) {
    const conflictsA = matchingConfig.categoryContradictions[catA] || [];
    const conflictsB = matchingConfig.categoryContradictions[catB] || [];
    if (conflictsA.includes(catB) || conflictsB.includes(catA)) {
      return true;
    }
  }

  // Explicit item-level contradiction guard (e.g. wallet vs book)
  const nA = String(nameA).toLowerCase();
  const nB = String(nameB).toLowerCase();
  const isWalletA = /\b(wallet|cardholder|purse)\b/.test(nA);
  const isBookA = /\b(book|textbook|notebook|novel)\b/.test(nA);
  const isWalletB = /\b(wallet|cardholder|purse)\b/.test(nB);
  const isBookB = /\b(book|textbook|notebook|novel)\b/.test(nB);
  if ((isWalletA && isBookB) || (isBookA && isWalletB)) {
    return true;
  }

  return false;
}

function computeCategoryCompatibility(catA = '', catB = '', nameA = '', nameB = '') {
  const contradiction = isCategoryContradiction(catA, catB, nameA, nameB);
  if (contradiction) return { score: 0, contradiction: true };

  const nameOverlap = jaccardSimilarity(tokenize(nameA), tokenize(nameB));
  if (catA && catB && catA.toLowerCase() === catB.toLowerCase()) {
    return {
      score: Number(Math.min(1, 0.75 + nameOverlap * 0.25).toFixed(4)),
      contradiction: false,
    };
  }
  if (catA === 'Other' || catB === 'Other') {
    return {
      score: Number((0.45 + nameOverlap * 0.35).toFixed(4)),
      contradiction: false,
    };
  }
  return {
    score: Number((0.25 + nameOverlap * 0.4).toFixed(4)),
    contradiction: false,
  };
}

/**
 * Evaluates a Lost + Found candidate pair according to CampusConnect matchingConfig rules.
 */
function scoreCandidatePair({
  lostReport,
  foundReport,
  descriptionSimilarity = 0,
  imageSimilarity = null,
  imageToTextSimilarity = null,
}) {
  const locationCompatibility = computeLocationCompatibility(
    lostReport.location,
    foundReport.location
  );
  const dateTimeCompatibility = computeDateTimeCompatibility(
    lostReport.date,
    lostReport.approximateTime,
    foundReport.date,
    foundReport.approximateTime
  );
  const { score: categoryCompatibility, contradiction: categoryContradiction } =
    computeCategoryCompatibility(
      lostReport.category,
      foundReport.category,
      lostReport.itemName,
      foundReport.itemName
    );

  const metadataScore =
    locationCompatibility * matchingConfig.locationPriority +
    dateTimeCompatibility * matchingConfig.dateTimePriority;

  const bothHaveImages = Boolean(lostReport.imageUrl && foundReport.imageUrl);
  const imageCompared = bothHaveImages && imageSimilarity !== null && imageSimilarity !== undefined;

  const descHigh = descriptionSimilarity >= matchingConfig.descriptionSimilarityThreshold;
  const imgMatches =
    imageCompared && imageSimilarity >= matchingConfig.imageSimilarityThreshold;

  const reasons = [];
  let ruleApplied = 'metadata_and_semantic_composite';
  let finalRankingScore = 0;

  if (imageCompared) {
    if (descHigh && imgMatches) {
      finalRankingScore = matchingConfig.rankingRules.descHighAndImageMatch;
      ruleApplied = 'desc_high_and_image_match';
      reasons.push(
        `High semantic description match (${Math.round(descriptionSimilarity * 100)}%) and matching CLIP image similarity (${Math.round(imageSimilarity * 100)}%)`
      );
    } else if (descHigh && !imgMatches) {
      finalRankingScore = matchingConfig.rankingRules.descHighAndImageMismatch;
      ruleApplied = 'desc_high_image_mismatch';
      reasons.push(
        `High description match (${Math.round(descriptionSimilarity * 100)}%) but low visual image similarity (${Math.round(imageSimilarity * 100)}%)`
      );
    } else if (!descHigh && imgMatches) {
      finalRankingScore = matchingConfig.rankingRules.imageMatchAndDescLow;
      ruleApplied = 'image_match_desc_low_manual_review';
      reasons.push(
        `Visual image match (${Math.round(imageSimilarity * 100)}%) with lower description similarity (${Math.round(descriptionSimilarity * 100)}%) — queued for manual review`
      );
    } else {
      const composite =
        descriptionSimilarity * 0.4 +
        imageSimilarity * 0.25 +
        metadataScore * 0.25 +
        categoryCompatibility * 0.1;
      finalRankingScore = Math.round(composite * 100);
      ruleApplied = 'below_thresholds_composite';
    }
  } else {
    // Missing image on either report: skip image comparison completely; never treat as mismatch
    if (descHigh) {
      const { descHighNoImageBase, descHighNoImageMax } = matchingConfig.rankingRules;
      const bonus =
        (metadataScore * 0.7 + categoryCompatibility * 0.3) *
        (descHighNoImageMax - descHighNoImageBase);
      finalRankingScore = Math.round(descHighNoImageBase + bonus);
      ruleApplied = 'desc_high_image_skipped';
      reasons.push(
        `High semantic description match (${Math.round(descriptionSimilarity * 100)}%); image comparison skipped (missing image on one or both reports)`
      );
    } else {
      const crossModalBoost =
        imageToTextSimilarity !== null &&
        imageToTextSimilarity >= matchingConfig.imageToTextThreshold
          ? 0.08
          : 0;
      const composite =
        descriptionSimilarity * 0.52 +
        metadataScore * 0.33 +
        categoryCompatibility * 0.15 +
        crossModalBoost;
      finalRankingScore = Math.round(Math.min(72, composite * 100));
      ruleApplied = 'no_image_composite';
      reasons.push('Image comparison skipped (missing image on one or both reports)');
    }
  }

  if (locationCompatibility >= 0.85) {
    reasons.push(`Strong location match: ${foundReport.location}`);
  } else if (locationCompatibility >= 0.5) {
    reasons.push(`Related campus zone: ${foundReport.location}`);
  }

  if (dateTimeCompatibility >= 0.85) {
    reasons.push('Reported within the same day / close time window');
  }

  if (imageToTextSimilarity !== null && imageToTextSimilarity >= matchingConfig.imageToTextThreshold) {
    reasons.push(
      `CLIP cross-modal image-to-text alignment (${Math.round(imageToTextSimilarity * 100)}%)`
    );
  }

  if (categoryContradiction) {
    finalRankingScore = Math.round(finalRankingScore * matchingConfig.contradictionPenaltyFactor);
    ruleApplied = `${ruleApplied}_with_category_contradiction`;
    reasons.push(
      `Category contradiction penalty applied (${lostReport.category} vs ${foundReport.category})`
    );
  } else if (categoryCompatibility >= 0.75) {
    reasons.push(`Matching category: ${lostReport.category}`);
  }

  finalRankingScore = Math.max(0, Math.min(100, finalRankingScore));

  return {
    descriptionSimilarity: Number(descriptionSimilarity.toFixed(4)),
    imageSimilarity: imageCompared ? Number(imageSimilarity.toFixed(4)) : null,
    locationCompatibility: Number(locationCompatibility.toFixed(4)),
    dateTimeCompatibility: Number(dateTimeCompatibility.toFixed(4)),
    categoryCompatibility: Number(categoryCompatibility.toFixed(4)),
    finalRankingScore,
    matchingDetails: {
      reasons,
      imageCompared,
      imageToTextSimilarity:
        imageToTextSimilarity !== null ? Number(imageToTextSimilarity.toFixed(4)) : null,
      categoryContradiction,
      ruleApplied,
    },
  };
}

module.exports = {
  computeLocationCompatibility,
  computeDateTimeCompatibility,
  computeCategoryCompatibility,
  isCategoryContradiction,
  scoreCandidatePair,
};
