/**
 * Central configuration for the CampusConnect AI Matching Engine.
 * All thresholds, priorities, category contradiction rules, and batching limits
 * live here so they can be tuned without touching service logic.
 */

const CATEGORY_CONTRADICTIONS = {
  'ID Cards & Wallets': ['Books & Notes', 'Water Bottles & Gear', 'Clothing & Accessories'],
  'Books & Notes': ['ID Cards & Wallets', 'Keys & Access', 'Electronics'],
  'Keys & Access': ['Books & Notes', 'Clothing & Accessories', 'Water Bottles & Gear'],
  'Water Bottles & Gear': ['ID Cards & Wallets', 'Keys & Access', 'Electronics'],
  Electronics: ['Water Bottles & Gear', 'Clothing & Accessories', 'Books & Notes'],
  'Bags & Backpacks': ['Keys & Access', 'ID Cards & Wallets'],
  'Clothing & Accessories': ['Electronics', 'Keys & Access', 'ID Cards & Wallets'],
};

const matchingConfig = {
  // Metadata priorities (50% location, 50% date/time)
  locationPriority: 0.5,
  dateTimePriority: 0.5,

  // Semantic & visual similarity thresholds (0..1)
  descriptionSimilarityThreshold: 0.8,
  imageSimilarityThreshold: 0.78,
  imageToTextThreshold: 0.24,

  // Application ranking rules (0..100)
  rankingRules: {
    descHighAndImageMatch: 90,
    descHighAndImageMismatch: 40,
    imageMatchAndDescLow: 30,
    // Base range when either report has no image (image comparison is skipped)
    descHighNoImageBase: 75,
    descHighNoImageMax: 88,
  },

  // Minimum score required to persist a Match document
  minSaveScore: 30,

  // Category contradiction rules
  categoryContradictions: CATEGORY_CONTRADICTIONS,
  contradictionPenaltyFactor: 0.45,

  // Date/time compatibility windows (in hours)
  dateTimeWindows: {
    exactHours: 2,
    sameDayHours: 24,
    nearDaysHours: 72,
    maxHours: 24 * 14,
  },

  // Text embedding versioning & validation
  textEmbeddingVersion: 'nomic-embed-text-v1.5-transformers-v1',
  expectedTextEmbeddingDimensions: 768,

  // Candidate & AI request safeguards
  maxCandidatesPerReport: 25,
  embeddingBatchSize: Number(process.env.TEXT_EMBEDDING_BATCH_SIZE) || 10,
  retryAttempts: 2,
  retryDelayMs: 600,
  cacheTtlMs: 15 * 60 * 1000,
};

module.exports = matchingConfig;
