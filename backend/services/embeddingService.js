// const axios = require('axios');
// const matchingConfig = require('../config/matchingConfig');

// const embeddingCache = new Map();

// function getCacheKey(model, text) {
//   return `${model}::${text}`;
// }

// function getCachedEmbedding(model, text) {
//   const key = getCacheKey(model, text);
//   const entry = embeddingCache.get(key);
//   if (!entry) return null;
//   if (Date.now() - entry.ts > matchingConfig.cacheTtlMs) {
//     embeddingCache.delete(key);
//     return null;
//   }
//   return entry.vector;
// }

// function setCachedEmbedding(model, text, vector) {
//   if (embeddingCache.size > 1000) {
//     const oldestKey = embeddingCache.keys().next().value;
//     if (oldestKey) embeddingCache.delete(oldestKey);
//   }
//   embeddingCache.set(getCacheKey(model, text), { vector, ts: Date.now() });
// }

// function cosineSimilarity(vecA, vecB) {
//   if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
//     return 0;
//   }
//   let dot = 0;
//   let normA = 0;
//   let normB = 0;
//   for (let i = 0; i < vecA.length; i += 1) {
//     const a = Number(vecA[i]) || 0;
//     const b = Number(vecB[i]) || 0;
//     dot += a * b;
//     normA += a * a;
//     normB += b * b;
//   }
//   const denom = Math.sqrt(normA) * Math.sqrt(normB);
//   if (denom === 0) return 0;
//   const sim = dot / denom;
//   return Math.max(0, Math.min(1, Number(sim.toFixed(4))));
// }

// function buildReportTextForEmbedding(report) {
//   const parts = [
//     report.itemName ? `Item: ${report.itemName}` : '',
//     report.category ? `Category: ${report.category}` : '',
//     report.description ? `Description: ${report.description}` : '',
//   ].filter(Boolean);
//   return parts.join('. ').trim();
// }

// function sleep(ms) {
//   return new Promise((resolve) => setTimeout(resolve, ms));
// }

// /**
//  * Default Ollama Cloud / Ollama API adapter for Nomic Embed Text.
//  */
// // const defaultOllamaAdapter = {
// //   name: 'ollama-nomic-embed-text',

// //   isConfigured() {
// //     const url = process.env.OLLAMA_API_URL || 'https://ollama.com/api';
// //     const key = process.env.OLLAMA_API_KEY || '';
// //     const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
// //     if (isLocal) return true;
// //     return Boolean(key && !key.startsWith('your_'));
// //   },

// //   async embedBatch(texts) {
// //     const baseUrl = (process.env.OLLAMA_API_URL || 'https://ollama.com/api').replace(/\/+$/, '');
// //     const apiKey = process.env.OLLAMA_API_KEY || '';
// //     const model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
// //     const timeout = Number(process.env.OLLAMA_TIMEOUT_MS) || 15000;

// //     if (!this.isConfigured()) {
// //       throw new Error('OLLAMA_API_KEY is not configured for Ollama Cloud embeddings.');
// //     }

// //     const headers = {
// //       'Content-Type': 'application/json',
// //     };
// //     if (apiKey && !apiKey.startsWith('your_')) {
// //       headers.Authorization = `Bearer ${apiKey}`;
// //     }

// //     // Ollama /api/embed accepts { model, input: string | string[] }
// //     const endpoint = baseUrl.endsWith('/embed') ? baseUrl : `${baseUrl}/embed`;
// //     const response = await axios.post(
// //       endpoint,
// //       { model, input: texts },
// //       { headers, timeout }
// //     );

// //     const data = response.data || {};
// //     const vectors = Array.isArray(data.embeddings)
// //       ? data.embeddings
// //       : Array.isArray(data.data)
// //       ? data.data.map((d) => d.embedding)
// //       : Array.isArray(data.embedding)
// //       ? [data.embedding]
// //       : null;

// //     if (!vectors || vectors.length !== texts.length || !Array.isArray(vectors[0]) || vectors[0].length === 0) {
// //       throw new Error(
// //         `Ollama embedding endpoint (${endpoint}) did not return valid numeric vectors for model "${model}".`
// //       );
// //     }

// //     return vectors;
// //   },
// // };


// let activeAdapter = defaultOllamaAdapter;

// function setEmbeddingAdapter(adapter) {
//   activeAdapter = adapter || defaultOllamaAdapter;
// }

// function getEmbeddingAdapter() {
//   return activeAdapter;
// }

// function clearEmbeddingCache() {
//   embeddingCache.clear();
// }

// async function generateEmbeddings(texts = []) {
//   const cleanTexts = texts.map((t) => String(t || '').trim());
//   if (cleanTexts.length === 0) return [];

//   const model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
//   const results = new Array(cleanTexts.length).fill(null);
//   const missingIndices = [];
//   const missingTexts = [];

//   for (let i = 0; i < cleanTexts.length; i += 1) {
//     if (!cleanTexts[i]) {
//       results[i] = [];
//       continue;
//     }
//     const cached = getCachedEmbedding(model, cleanTexts[i]);
//     if (cached) {
//       results[i] = cached;
//     } else {
//       missingIndices.push(i);
//       missingTexts.push(cleanTexts[i]);
//     }
//   }

//   if (missingTexts.length === 0) {
//     return results;
//   }

//   const batchSize = matchingConfig.embeddingBatchSize || 10;
//   for (let offset = 0; offset < missingTexts.length; offset += batchSize) {
//     const chunkTexts = missingTexts.slice(offset, offset + batchSize);
//     const chunkIndices = missingIndices.slice(offset, offset + batchSize);

//     let lastErr;
//     for (let attempt = 0; attempt <= matchingConfig.retryAttempts; attempt += 1) {
//       try {
//         const vectors = await activeAdapter.embedBatch(chunkTexts);
//         for (let j = 0; j < chunkIndices.length; j += 1) {
//           const vec = vectors[j];
//           setCachedEmbedding(model, chunkTexts[j], vec);
//           results[chunkIndices[j]] = vec;
//         }
//         lastErr = null;
//         break;
//       } catch (err) {
//         lastErr = err;
//         if (attempt < matchingConfig.retryAttempts) {
//           await sleep(matchingConfig.retryDelayMs * (attempt + 1));
//         }
//       }
//     }

//     if (lastErr) {
//       throw new Error(`Embedding generation failed: ${lastErr.message}`);
//     }
//   }

//   return results;
// }

// async function generateEmbedding(text) {
//   const [vec] = await generateEmbeddings([text]);
//   return vec;
// }

// /**
//  * Reuses stored report.textEmbedding if already populated and forceRefresh is false.
//  */
// async function ensureReportEmbedding(report, { forceRefresh = false } = {}) {
//   if (!forceRefresh && Array.isArray(report.textEmbedding) && report.textEmbedding.length > 0) {
//     return report.textEmbedding;
//   }
//   const text = buildReportTextForEmbedding(report);
//   const vector = await generateEmbedding(text);
//   report.textEmbedding = vector;
//   return vector;
// }

// /**
//  * Explicitly verifies that the configured Ollama Cloud account and model
//  * support the embedding endpoint (does not rely on /api/tags model listing).
//  */
// async function verifyEmbeddingEndpoint() {
//   try {
//     const vec = await activeAdapter.embedBatch(['CampusConnect embedding health check']);
//     return {
//       ok: Array.isArray(vec?.[0]) && vec[0].length > 0,
//       dimensions: vec?.[0]?.length || 0,
//       model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
//       adapter: activeAdapter.name,
//     };
//   } catch (err) {
//     return {
//       ok: false,
//       error: err.message,
//       model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
//       adapter: activeAdapter.name,
//     };
//   }
// }

// module.exports = {
//   cosineSimilarity,
//   buildReportTextForEmbedding,
//   generateEmbeddings,
//   generateEmbedding,
//   ensureReportEmbedding,
//   verifyEmbeddingEndpoint,
//   setEmbeddingAdapter,
//   getEmbeddingAdapter,
//   clearEmbeddingCache,
// };

const axios = require('axios');
const matchingConfig = require('../config/matchingConfig');

const embeddingCache = new Map();

function getCacheKey(model, text) {
  return `${model}::${text}`;
}

function getCachedEmbedding(model, text) {
  const entry = embeddingCache.get(getCacheKey(model, text));
  if (!entry) return null;

  if (Date.now() - entry.ts > matchingConfig.cacheTtlMs) {
    embeddingCache.delete(getCacheKey(model, text));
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

function buildReportTextForEmbedding(report) {
  const parts = [
    report.itemName ? `Item: ${report.itemName}` : '',
    report.category ? `Category: ${report.category}` : '',
    report.description ? `Description: ${report.description}` : '',
  ].filter(Boolean);

  return parts.join('. ').trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getOllamaEndpoint() {
  const baseUrl = (
    process.env.OLLAMA_API_URL || 'http://127.0.0.1:11434'
  ).replace(/\/+$/, '');

  if (baseUrl.endsWith('/api/embeddings')) return baseUrl;
  if (baseUrl.endsWith('/api')) return `${baseUrl}/embeddings`;

  return `${baseUrl}/api/embeddings`;
}

const defaultOllamaAdapter = {
  name: 'ollama-local-nomic-embed-text',

  isConfigured() {
    const url = process.env.OLLAMA_API_URL || 'http://127.0.0.1:11434';
    return url.includes('localhost') || url.includes('127.0.0.1');
  },

  async embedBatch(texts) {
    if (!this.isConfigured()) {
      throw new Error('Local Ollama URL is not configured.');
    }

    const endpoint = getOllamaEndpoint();
    const model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
    const timeout = Number(process.env.OLLAMA_TIMEOUT_MS) || 60000;

    const vectors = await Promise.all(
      texts.map(async (text) => {
        const response = await axios.post(
          endpoint,
          {
            model,
            prompt: text,
          },
          {
            headers: {
              'Content-Type': 'application/json',
            },
            timeout,
          }
        );

        const vector = response.data?.embedding;

        if (!Array.isArray(vector) || vector.length === 0) {
          throw new Error(
            `Ollama returned an invalid embedding for model "${model}".`
          );
        }

        return vector;
      })
    );

    return vectors;
  },
};

let activeAdapter = defaultOllamaAdapter;

function setEmbeddingAdapter(adapter) {
  activeAdapter = adapter || defaultOllamaAdapter;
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

  const model = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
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

  const batchSize = matchingConfig.embeddingBatchSize || 10;

  for (let offset = 0; offset < missingTexts.length; offset += batchSize) {
    const chunkTexts = missingTexts.slice(offset, offset + batchSize);
    const chunkIndices = missingIndices.slice(offset, offset + batchSize);

    let lastError;

    for (
      let attempt = 0;
      attempt <= matchingConfig.retryAttempts;
      attempt += 1
    ) {
      try {
        const vectors = await activeAdapter.embedBatch(chunkTexts);

        for (let j = 0; j < chunkIndices.length; j += 1) {
          const vector = vectors[j];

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

async function ensureReportEmbedding(report, { forceRefresh = false } = {}) {
  if (
    !forceRefresh &&
    Array.isArray(report.textEmbedding) &&
    report.textEmbedding.length > 0
  ) {
    return report.textEmbedding;
  }

  const text = buildReportTextForEmbedding(report);
  const vector = await generateEmbedding(text);

  report.textEmbedding = vector;
  return vector;
}

async function verifyEmbeddingEndpoint() {
  try {
    const vectors = await activeAdapter.embedBatch([
      'CampusConnect embedding health check',
    ]);

    return {
      ok: Array.isArray(vectors?.[0]) && vectors[0].length > 0,
      dimensions: vectors?.[0]?.length || 0,
      model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
      adapter: activeAdapter.name,
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message,
      model: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
      adapter: activeAdapter.name,
    };
  }
}

module.exports = {
  cosineSimilarity,
  buildReportTextForEmbedding,
  generateEmbeddings,
  generateEmbedding,
  ensureReportEmbedding,
  verifyEmbeddingEndpoint,
  setEmbeddingAdapter,
  getEmbeddingAdapter,
  clearEmbeddingCache,
};
