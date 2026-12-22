const axios = require('axios');
const matchingConfig = require('../config/matchingConfig');

const imageEmbeddingCache = new Map();
const textEmbeddingCache = new Map();

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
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
  const sim = dot / denom;
  return Math.max(0, Math.min(1, Number(sim.toFixed(4))));
}

function l2Normalize(arr) {
  const vec = Array.from(arr || []);
  let sumSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

function getCached(cache, key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > matchingConfig.cacheTtlMs) {
    cache.delete(key);
    return null;
  }
  return entry.vector;
}

function setCached(cache, key, vector) {
  if (cache.size > 500) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { vector, ts: Date.now() });
}

/**
 * Fetches and preprocesses an image source (HTTPS URL or data URI) into a Buffer + mimeType.
 */
async function preprocessImageInput(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    throw new Error('Image URL is required for CLIP preprocessing.');
  }

  if (imageUrl.startsWith('data:image/')) {
    const commaIdx = imageUrl.indexOf(',');
    if (commaIdx === -1) throw new Error('Malformed data URI image.');
    const meta = imageUrl.slice(5, commaIdx);
    const mimeType = meta.split(';')[0] || 'image/png';
    const base64 = imageUrl.slice(commaIdx + 1);
    return { buffer: Buffer.from(base64, 'base64'), mimeType };
  }

  const timeout = Number(process.env.CLIP_TIMEOUT_MS) || 20000;
  const res = await axios.get(imageUrl, {
    responseType: 'arraybuffer',
    timeout,
    maxContentLength: 10 * 1024 * 1024,
  });

  const mimeType = res.headers['content-type'] || 'image/jpeg';
  return { buffer: Buffer.from(res.data), mimeType };
}

/**
 * Local ONNX Runtime CLIP adapter via @huggingface/transformers.
 * Runs CLIPVisionModelWithProjection and CLIPTextModelWithProjection in pure Node.js.
 */
const onnxTransformersClipAdapter = {
  name: 'onnx-transformers-clip',
  _pipelinePromise: null,

  async _loadModels() {
    if (!this._pipelinePromise) {
      this._pipelinePromise = (async () => {
        const {
          AutoProcessor,
          AutoTokenizer,
          CLIPVisionModelWithProjection,
          CLIPTextModelWithProjection,
          RawImage,
        } = await import('@huggingface/transformers');

        const modelId = process.env.CLIP_MODEL || 'Xenova/clip-vit-base-patch32';
        const [processor, tokenizer, visionModel, textModel] = await Promise.all([
          AutoProcessor.from_pretrained(modelId),
          AutoTokenizer.from_pretrained(modelId),
          CLIPVisionModelWithProjection.from_pretrained(modelId),
          CLIPTextModelWithProjection.from_pretrained(modelId),
        ]);

        return { processor, tokenizer, visionModel, textModel, RawImage };
      })();
    }
    return this._pipelinePromise;
  },

  isConfigured() {
    return (process.env.CLIP_PROVIDER || 'transformers') === 'transformers';
  },

  async embedImage(imageUrl) {
    const { buffer, mimeType } = await preprocessImageInput(imageUrl);
    const { processor, visionModel, RawImage } = await this._loadModels();
    const blob = new Blob([buffer], { type: mimeType });
    const rawImage = await RawImage.fromBlob(blob);
    const inputs = await processor(rawImage);
    const { image_embeds } = await visionModel(inputs);
    return l2Normalize(image_embeds.data);
  },

  async embedText(text) {
    const { tokenizer, textModel } = await this._loadModels();
    const inputs = tokenizer([String(text || '').trim()], { padding: true, truncation: true });
    const { text_embeds } = await textModel(inputs);
    return l2Normalize(text_embeds.data);
  },
};

/**
 * Hosted CLIP HTTP Inference API adapter (e.g. Hugging Face Inference / custom CLIP endpoint).
 */
const hostedHttpClipAdapter = {
  name: 'hosted-http-clip',

  isConfigured() {
    const url = process.env.CLIP_API_URL || '';
    const key = process.env.CLIP_API_KEY || '';
    return Boolean(url && key && !key.startsWith('your_'));
  },

  async embedImage(imageUrl) {
    const url = process.env.CLIP_API_URL;
    const key = process.env.CLIP_API_KEY;
    const timeout = Number(process.env.CLIP_TIMEOUT_MS) || 20000;
    if (!this.isConfigured()) {
      throw new Error('CLIP_API_URL / CLIP_API_KEY not configured for hosted CLIP inference.');
    }
    const { buffer, mimeType } = await preprocessImageInput(imageUrl);
    const response = await axios.post(
      url,
      {
        inputs: `data:${mimeType};base64,${buffer.toString('base64')}`,
        mode: 'image',
      },
      {
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        timeout,
      }
    );
    const vec = Array.isArray(response.data?.embedding)
      ? response.data.embedding
      : Array.isArray(response.data)
      ? response.data
      : null;
    if (!vec || vec.length === 0) {
      throw new Error('Hosted CLIP API did not return a valid image embedding vector.');
    }
    return l2Normalize(vec);
  },

  async embedText(text) {
    const url = process.env.CLIP_API_URL;
    const key = process.env.CLIP_API_KEY;
    const timeout = Number(process.env.CLIP_TIMEOUT_MS) || 20000;
    if (!this.isConfigured()) {
      throw new Error('CLIP_API_URL / CLIP_API_KEY not configured for hosted CLIP inference.');
    }
    const response = await axios.post(
      url,
      {
        inputs: String(text || '').trim(),
        mode: 'text',
      },
      {
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        timeout,
      }
    );
    const vec = Array.isArray(response.data?.embedding)
      ? response.data.embedding
      : Array.isArray(response.data)
      ? response.data
      : null;
    if (!vec || vec.length === 0) {
      throw new Error('Hosted CLIP API did not return a valid text embedding vector.');
    }
    return l2Normalize(vec);
  },
};

let activeClipAdapter =
  (process.env.CLIP_PROVIDER || 'transformers') === 'huggingface' ||
  (process.env.CLIP_PROVIDER || 'transformers') === 'custom'
    ? hostedHttpClipAdapter
    : onnxTransformersClipAdapter;

function setClipAdapter(adapter) {
  activeClipAdapter = adapter || onnxTransformersClipAdapter;
}

function getClipAdapter() {
  return activeClipAdapter;
}

function clearClipCache() {
  imageEmbeddingCache.clear();
  textEmbeddingCache.clear();
}

async function getImageEmbedding(imageUrl) {
  if (!imageUrl) return null;
  const cached = getCached(imageEmbeddingCache, imageUrl);
  if (cached) return cached;

  const vec = await activeClipAdapter.embedImage(imageUrl);
  setCached(imageEmbeddingCache, imageUrl, vec);
  return vec;
}

async function getTextEmbedding(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const cached = getCached(textEmbeddingCache, clean);
  if (cached) return cached;

  const vec = await activeClipAdapter.embedText(clean);
  setCached(textEmbeddingCache, clean, vec);
  return vec;
}

async function ensureReportImageEmbedding(report) {
  if (!report?.imageUrl) return null;
  if (Array.isArray(report.imageEmbedding) && report.imageEmbedding.length > 0) {
    return report.imageEmbedding;
  }
  const vec = await getImageEmbedding(report.imageUrl);
  report.imageEmbedding = vec;
  return vec;
}

async function compareImages(imageUrlA, imageUrlB) {
  if (!imageUrlA || !imageUrlB) return null;
  const [vecA, vecB] = await Promise.all([
    getImageEmbedding(imageUrlA),
    getImageEmbedding(imageUrlB),
  ]);
  return cosineSimilarity(vecA, vecB);
}

async function compareImageToText(imageUrl, text) {
  if (!imageUrl || !text) return null;
  const [imgVec, txtVec] = await Promise.all([
    getImageEmbedding(imageUrl),
    getTextEmbedding(text),
  ]);
  return cosineSimilarity(imgVec, txtVec);
}

module.exports = {
  cosineSimilarity,
  preprocessImageInput,
  getImageEmbedding,
  getTextEmbedding,
  ensureReportImageEmbedding,
  compareImages,
  compareImageToText,
  setClipAdapter,
  getClipAdapter,
  clearClipCache,
  onnxTransformersClipAdapter,
  hostedHttpClipAdapter,
};
