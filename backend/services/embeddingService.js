const matchingConfig = require('../config/matchingConfig');

const DEFAULT_MODEL = 'nomic-ai/nomic-embed-text-v1.5';
const CURRENT_EMBEDDING_VERSION =
  matchingConfig.textEmbeddingVersion || 'nomic-embed-text-v1.5-transformers-v1';

const embeddingCache = new Map();

function getModelId() {
  return process.env.TEXT_EMBEDDING_MODEL || DEFAULT_MODEL;
}

function getCacheKey(model, text) {
  return `${CURRENT_EMBEDDING_VERSION}::${model}::${text}`;
}

function getCachedEmbedding(model, text) {
  const key = getCacheKey(model, text);
  const entry = embeddingCache.get(key);
  if (!entry) return null;

  if (Date.now() - entry.ts > matchingConfig.cacheTtlMs) {
    embeddingCache.delete(key);
    return null;
  }

  return entry.vector;
}

function setCachedEmbedding(model, text, vector) {
  if (embeddingCache.size > 1000) {
    const oldestKey = embeddingCache.keys().next().value;
    if (oldestKey) embeddingCache.delete(oldestKey);
  }

  embeddingCache.set(getCacheKey(model, text), {
    vector,
    ts: Date.now(),
  });
}

function isValidEmbeddingVector(vec) {
  return (
    Array.isArray(vec) &&
    vec.length > 0 &&
    vec.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function isReportEmbeddingCurrent(report) {
  return (
    Boolean(report) &&
    report.embeddingVersion === CURRENT_EMBEDDING_VERSION &&
    isValidEmbeddingVector(report.textEmbedding)
  );
}

function cosineSimilarity(vecA, vecB) {
  if (
    !Array.isArray(vecA) ||
    !Array.isArray(vecB) ||
    vecA.length === 0 ||
    vecA.length !== vecB.length
  ) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;

  return Math.max(0, Math.min(1, Number((dot / denom).toFixed(4))));
}

/**
 * Formats a report into Nomic Embed Text's recommended prefixed format.
 * Defaults to `search_document:` for stored lost/found report descriptions.
 */
function buildReportTextForEmbedding(report, { prefix = 'search_document' } = {}) {
  const parts = [
    report.itemName ? `Item: ${report.itemName}` : '',
    report.category ? `Category: ${report.category}` : '',
    report.description ? `Description: ${report.description}` : '',
  ].filter(Boolean);

  const body = parts.join('. ').trim();
  if (!body) return '';

  const cleanPrefix = prefix.replace(/:+$/, '');
  return `${cleanPrefix}: ${body}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Direct Node.js CPU/ONNX inference adapter for nomic-ai/nomic-embed-text-v1.5
 * via @huggingface/transformers. Eliminates Ollama & external paid AI APIs.
 */
const transformersNomicAdapter = {
  name: 'transformers-nomic-embed-text-v1.5',
  _pipelinePromise: null,
  _actualDimensions: null,

  isConfigured() {
    return (process.env.TEXT_EMBEDDING_PROVIDER || 'transformers') === 'transformers';
  },

  async _getExtractor() {
    if (!this._pipelinePromise) {
      this._pipelinePromise = (async () => {
        const modelId = getModelId();
        const device = process.env.TEXT_EMBEDDING_DEVICE || 'cpu';
        console.log(`[AI:Nomic] Initializing Transformers.js pipeline (${modelId}, device=${device})...`);
        const { pipeline } = await import('@huggingface/transformers');
        const extractor = await pipeline('feature-extraction', modelId, { device });
        console.log(`[AI:Nomic] Model loaded successfully (${modelId}).`);
        return extractor;
      })().catch((err) => {
        this._pipelinePromise = null;
        console.error(`[AI:Nomic] Initialization failed: ${err.message}`);
        throw err;
      });
    }
    return this._pipelinePromise;
  },

  async embedBatch(texts) {
    if (!this.isConfigured()) {
      throw new Error('Transformers.js text embedding provider is disabled.');
    }

    const timeoutMs = Number(process.env.TEXT_EMBEDDING_TIMEOUT_MS) || 60000;
    const extractor = await withTimeout(
      this._getExtractor(),
      timeoutMs,
      'Nomic model initialization'
    );

    const prefixedTexts = texts.map((t) => {
      const clean = String(t || '').trim();
      if (/^(search_document|search_query|classification|clustering):/i.test(clean)) {
        return clean;
      }
      return `search_document: ${clean}`;
    });

    const output = await withTimeout(
      extractor(prefixedTexts, {
        pooling: 'mean',
        normalize: true,
      }),
      timeoutMs,
      'Nomic embedding inference'
    );

    const vectors = output.tolist();
    if (!Array.isArray(vectors) || vectors.length !== prefixedTexts.length) {
      throw new Error('Transformers.js Nomic pipeline returned mismatched batch size.');
    }

    for (const vec of vectors) {
      if (!isValidEmbeddingVector(vec)) {
        throw new Error('Transformers.js Nomic pipeline returned invalid or non-finite vector.');
      }
    }

    if (!this._actualDimensions && vectors[0]) {
      this._actualDimensions = vectors[0].length;
    }

    return vectors;
  },
};

let activeAdapter = transformersNomicAdapter;

function setEmbeddingAdapter(adapter) {
  activeAdapter = adapter || transformersNomicAdapter;
}

function getEmbeddingAdapter() {
  return activeAdapter;
}

function clearEmbeddingCache() {
  embeddingCache.clear();
}

async function generateEmbeddings(texts = []) {
  const cleanTexts = texts.map((text) => String(text || '').trim());
  if (cleanTexts.length === 0) return [];

  const model = getModelId();
  const results = new Array(cleanTexts.length).fill(null);
  const missingIndices = [];
  const missingTexts = [];

  for (let i = 0; i < cleanTexts.length; i += 1) {
    if (!cleanTexts[i]) {
      results[i] = [];
      continue;
    }

    const cached = getCachedEmbedding(model, cleanTexts[i]);
    if (cached) {
      results[i] = cached;
    } else {
      missingIndices.push(i);
      missingTexts.push(cleanTexts[i]);
    }
  }

  if (missingTexts.length === 0) return results;

  const batchSize =
    Number(process.env.TEXT_EMBEDDING_BATCH_SIZE) || matchingConfig.embeddingBatchSize || 10;

  for (let offset = 0; offset < missingTexts.length; offset += batchSize) {
    const chunkTexts = missingTexts.slice(offset, offset + batchSize);
    const chunkIndices = missingIndices.slice(offset, offset + batchSize);

    let lastError;
    for (let attempt = 0; attempt <= matchingConfig.retryAttempts; attempt += 1) {
      try {
        const vectors = await activeAdapter.embedBatch(chunkTexts);

        for (let j = 0; j < chunkIndices.length; j += 1) {
          const vector = vectors[j];
          if (!isValidEmbeddingVector(vector)) {
            throw new Error('Embedding adapter returned invalid vector.');
          }
          setCachedEmbedding(model, chunkTexts[j], vector);
          results[chunkIndices[j]] = vector;
        }

        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        if (attempt < matchingConfig.retryAttempts) {
          await sleep(matchingConfig.retryDelayMs * (attempt + 1));
        }
      }
    }

    if (lastError) {
      throw new Error(`Embedding generation failed: ${lastError.message}`);
    }
  }

  return results;
}

async function generateEmbedding(text) {
  const [vector] = await generateEmbeddings([text]);
  return vector;
}

/**
 * Reuses stored report.textEmbedding only when its embeddingVersion matches
 * the current model version. Outdated (e.g. legacy Ollama) embeddings are
 * lazily regenerated without losing report data or matches.
 */
async function ensureReportEmbedding(report, { forceRefresh = false } = {}) {
  if (!forceRefresh && isReportEmbeddingCurrent(report)) {
    return report.textEmbedding;
  }

  const text = buildReportTextForEmbedding(report);
  const vector = await generateEmbedding(text);

  report.textEmbedding = vector;
  report.embeddingVersion = CURRENT_EMBEDDING_VERSION;
  return vector;
}

async function verifyEmbeddingEndpoint() {
  const model = getModelId();
  try {
    const vectors = await activeAdapter.embedBatch([
      'search_query: CampusConnect embedding health check',
    ]);
    const valid = isValidEmbeddingVector(vectors?.[0]);

    return {
      ok: valid,
      dimensions: valid ? vectors[0].length : 0,
      model,
      embeddingVersion: CURRENT_EMBEDDING_VERSION,
      adapter: activeAdapter.name,
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message,
      model,
      embeddingVersion: CURRENT_EMBEDDING_VERSION,
      adapter: activeAdapter.name,
    };
  }
}

module.exports = {
  CURRENT_EMBEDDING_VERSION,
  cosineSimilarity,
  isValidEmbeddingVector,
  isReportEmbeddingCurrent,
  buildReportTextForEmbedding,
  generateEmbeddings,
  generateEmbedding,
  ensureReportEmbedding,
  verifyEmbeddingEndpoint,
  setEmbeddingAdapter,
  getEmbeddingAdapter,
  clearEmbeddingCache,
  transformersNomicAdapter,
};
