process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-campusconnect-secret-key';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const matchingConfig = require('../config/matchingConfig');
const embeddingService = require('../services/embeddingService');
const clipService = require('../services/clipService');
const scoringService = require('../services/scoringService');
const matchingService = require('../services/matchingService');

const Report = require('../models/Report');
const Match = require('../models/Match');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');

// Deterministic semantic vectors for controlled scenario testing (not random/fake in prod, only test adapter fixtures)
const VEC_LAPTOP_A = [0.9, 0.4, 0.1, 0.0];
const VEC_LAPTOP_B = [0.88, 0.44, 0.12, 0.0]; // cosine ~0.998 (same item, different wording)
const VEC_BACKPACK = [0.1, 0.2, 0.95, 0.1]; // cosine ~0.27 with laptop
const VEC_GENERIC_BLACK = [0.85, 0.45, 0.15, 0.0]; // cosine ~0.99 with laptop

const IMG_MACBOOK_A = [0.95, 0.3, 0.0, 0.0];
const IMG_MACBOOK_B = [0.94, 0.33, 0.0, 0.0]; // cosine ~0.999 (similar image)
const IMG_BOTTLE = [0.0, 0.1, 0.99, 0.0]; // cosine ~0.03 (different image)

function installInMemoryModels() {
  const store = { reports: [], matches: [], notifications: [], logs: [] };

  const matchQuery = (doc, query = {}) => {
    for (const [k, v] of Object.entries(query)) {
      if (v && typeof v === 'object' && !(v instanceof mongoose.Types.ObjectId)) {
        if (v.$in && !v.$in.map(String).includes(String(doc[k]))) return false;
        continue;
      }
      if (String(doc[k]) !== String(v)) return false;
    }
    return true;
  };

  const wrap = (Model, col, raw) => {
    const doc = new Model(raw);
    doc._id = raw._id || new mongoose.Types.ObjectId();
    doc.createdAt = raw.createdAt || new Date();
    doc.updatedAt = raw.updatedAt || new Date();
    Object.assign(doc, raw);
    doc.save = async () => {
      const idx = store[col].findIndex((d) => String(d._id) === String(doc._id));
      const plain = { ...doc.toObject(), _id: doc._id, createdAt: doc.createdAt, updatedAt: new Date() };
      if (idx >= 0) store[col][idx] = plain;
      else store[col].push(plain);
      return doc;
    };
    return doc;
  };

  const patch = (Model, col) => {
    Model.create = async (data) => {
      const doc = wrap(Model, col, data);
      await doc.save();
      return doc;
    };
    Model.find = (filter = {}) => {
      const q = {
        sort() { return q; },
        limit(n) { q._limit = n; return q; },
        then(res, rej) {
          let rows = store[col].filter((d) => matchQuery(d, filter));
          if (q._limit) rows = rows.slice(0, q._limit);
          return Promise.resolve(rows.map((r) => wrap(Model, col, r))).then(res, rej);
        },
      };
      return q;
    };
    Model.findOne = (filter = {}) =>
      Promise.resolve(store[col].find((d) => matchQuery(d, filter)) || null).then((r) =>
        r ? wrap(Model, col, r) : null
      );
    Model.findById = (id) =>
      Promise.resolve(store[col].find((d) => String(d._id) === String(id)) || null).then((r) =>
        r ? wrap(Model, col, r) : null
      );
  };

  patch(Report, 'reports');
  patch(Match, 'matches');
  patch(Notification, 'notifications');
  patch(ActivityLog, 'logs');
  return store;
}

describe('CampusConnect AI Matching Engine (Task 4)', () => {
  let store;

  beforeEach(() => {
    store = installInMemoryModels();
    embeddingService.clearEmbeddingCache();
    clipService.clearClipCache();

    embeddingService.setEmbeddingAdapter({
      name: 'test-nomic-adapter',
      isConfigured: () => true,
      async embedBatch(texts) {
        return texts.map((t) => {
          const lower = t.toLowerCase();
          if (lower.includes('macbook') || lower.includes('apple laptop')) return VEC_LAPTOP_A;
          if (lower.includes('space gray') || lower.includes('aluminum notebook')) return VEC_LAPTOP_B;
          if (lower.includes('matte black')) return VEC_GENERIC_BLACK;
          return VEC_BACKPACK;
        });
      },
    });

    clipService.setClipAdapter({
      name: 'test-clip-adapter',
      isConfigured: () => true,
      async embedImage(url) {
        if (url.includes('macbook-a')) return IMG_MACBOOK_A;
        if (url.includes('macbook-b')) return IMG_MACBOOK_B;
        return IMG_BOTTLE;
      },
      async embedText(text) {
        if (text.toLowerCase().includes('macbook') || text.toLowerCase().includes('laptop')) {
          return IMG_MACBOOK_A;
        }
        return IMG_BOTTLE;
      },
    });
  });

  it('scores same item with different wording & similar images at 90% and notifies lost owner', async () => {
    const userLost = new mongoose.Types.ObjectId();
    const userFound = new mongoose.Types.ObjectId();

    const lost = await Report.create({
      reporterId: userLost,
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost my silver MacBook Pro near the library study tables.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:00',
      imageUrl: 'https://cdn.example.com/macbook-a.jpg',
      status: 'Open',
    });

    const found = await Report.create({
      reporterId: userFound,
      itemName: 'Apple Laptop',
      category: 'Electronics',
      description: 'Found an aluminum notebook with space gray finish on 2nd floor desk.',
      reportType: 'found',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '15:00',
      imageUrl: 'https://cdn.example.com/macbook-b.jpg',
      status: 'Open',
    });

    const res = await matchingService.processReportMatching(found);
    assert.equal(res.status, 'completed');
    assert.equal(res.matchesCreated, 1);

    assert.equal(store.matches.length, 1);
    const m = store.matches[0];
    assert.equal(m.finalRankingScore, matchingConfig.rankingRules.descHighAndImageMatch); // 90
    assert.ok(m.descriptionSimilarity >= 0.8);
    assert.ok(m.imageSimilarity >= 0.78);
    assert.equal(m.status, 'Suggested');

    // AI never confirms ownership or marks Recovered
    assert.notEqual(lost.status, 'Recovered');
    assert.notEqual(found.status, 'Recovered');

    // Lost owner notified
    assert.equal(store.notifications.length, 1);
    assert.equal(String(store.notifications[0].recipientId), String(userLost));
    assert.equal(store.notifications[0].type, 'match');
  });

  it('scores high description match with different images at 40%', async () => {
    const lostReport = {
      itemName: 'Matte Black Device',
      category: 'Electronics',
      description: 'Matte black item lost in science hall.',
      location: 'Science & Engineering Hall',
      date: '2026-12-18',
      approximateTime: '10:00',
      imageUrl: 'https://cdn.example.com/macbook-a.jpg',
    };
    const foundReport = {
      itemName: 'Matte Black Bottle',
      category: 'Electronics',
      description: 'Matte black item found in science hall.',
      location: 'Science & Engineering Hall',
      date: '2026-12-18',
      approximateTime: '10:30',
      imageUrl: 'https://cdn.example.com/bottle.jpg',
    };

    const scored = scoringService.scoreCandidatePair({
      lostReport,
      foundReport,
      descriptionSimilarity: 0.92,
      imageSimilarity: 0.12,
    });

    assert.equal(scored.finalRankingScore, matchingConfig.rankingRules.descHighAndImageMismatch); // 40
    assert.equal(scored.matchingDetails.ruleApplied, 'desc_high_image_mismatch');
  });

  it('scores similar image with description below 80% at 30% low-priority manual review', async () => {
    const lostReport = {
      itemName: 'Silver Laptop',
      category: 'Electronics',
      description: 'Lost my computer yesterday.',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '11:00',
      imageUrl: 'https://cdn.example.com/macbook-a.jpg',
    };
    const foundReport = {
      itemName: 'Found Device',
      category: 'Electronics',
      description: 'Turned in a small gadget at desk.',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '12:00',
      imageUrl: 'https://cdn.example.com/macbook-b.jpg',
    };

    const scored = scoringService.scoreCandidatePair({
      lostReport,
      foundReport,
      descriptionSimilarity: 0.45,
      imageSimilarity: 0.91,
    });

    assert.equal(scored.finalRankingScore, matchingConfig.rankingRules.imageMatchAndDescLow); // 30
    assert.equal(scored.matchingDetails.ruleApplied, 'image_match_desc_low_manual_review');
  });

  it('applies strong category contradiction penalty (wallet vs book)', async () => {
    const scored = scoringService.scoreCandidatePair({
      lostReport: {
        itemName: 'Leather Wallet',
        category: 'ID Cards & Wallets',
        description: 'Brown leather item lost in union.',
        location: 'Student Union Commons',
        date: '2026-12-18',
        approximateTime: '13:00',
        imageUrl: '',
      },
      foundReport: {
        itemName: 'Hardcover Textbook',
        category: 'Books & Notes',
        description: 'Brown leather-bound item found in union.',
        location: 'Student Union Commons',
        date: '2026-12-18',
        approximateTime: '13:15',
        imageUrl: '',
      },
      descriptionSimilarity: 0.85,
      imageSimilarity: null,
    });

    assert.equal(scored.matchingDetails.categoryContradiction, true);
    assert.equal(scored.categoryCompatibility, 0);
    assert.ok(scored.finalRankingScore < 45);
  });

  it('skips image comparison when image is missing on lost report OR missing on found report', async () => {
    const userLost = new mongoose.Types.ObjectId();
    const userFound = new mongoose.Types.ObjectId();

    // Missing image on lost report
    await Report.create({
      reporterId: userLost,
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost MacBook Pro 14 inch in Main Library.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:00',
      imageUrl: '',
      status: 'Open',
    });

    const foundWithImg = await Report.create({
      reporterId: userFound,
      itemName: 'Apple Laptop',
      category: 'Electronics',
      description: 'Found MacBook Pro 14 inch in Main Library.',
      reportType: 'found',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:20',
      imageUrl: 'https://cdn.example.com/macbook-b.jpg',
      status: 'Open',
    });

    await matchingService.processReportMatching(foundWithImg);
    assert.equal(store.matches.length, 1);
    assert.equal(store.matches[0].imageSimilarity, null);
    assert.equal(store.matches[0].matchingDetails.imageCompared, false);
    // Should NOT be penalized to 40% (missing image is NOT a mismatch)
    assert.ok(store.matches[0].finalRankingScore >= 75);

    // Now reset and test missing image on found report
    store.reports = [];
    store.matches = [];
    store.notifications = [];

    const lostWithImg = await Report.create({
      reporterId: userLost,
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost MacBook Pro 14 inch in Main Library.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:00',
      imageUrl: 'https://cdn.example.com/macbook-a.jpg',
      status: 'Open',
    });

    await Report.create({
      reporterId: userFound,
      itemName: 'Apple Laptop',
      category: 'Electronics',
      description: 'Found MacBook Pro 14 inch in Main Library.',
      reportType: 'found',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:20',
      imageUrl: '',
      status: 'Open',
    });

    await matchingService.processReportMatching(lostWithImg);
    assert.equal(store.matches.length, 1);
    assert.equal(store.matches[0].imageSimilarity, null);
    assert.ok(store.matches[0].finalRankingScore >= 75);
  });

  it('never compares lost vs lost or found vs found', async () => {
    const u1 = new mongoose.Types.ObjectId();
    const u2 = new mongoose.Types.ObjectId();

    await Report.create({
      reporterId: u1,
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost MacBook Pro 14 inch.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:00',
      status: 'Open',
    });

    const lost2 = await Report.create({
      reporterId: u2,
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost MacBook Pro 14 inch.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:05',
      status: 'Open',
    });

    const res = await matchingService.processReportMatching(lost2);
    assert.equal(res.matchesCreated, 0);
    assert.equal(store.matches.length, 0);
  });

  it('handles AI provider outage gracefully without crashing or inventing fake scores', async () => {
    embeddingService.setEmbeddingAdapter({
      name: 'failing-transformers-adapter',
      isConfigured: () => true,
      async embedBatch() {
        throw new Error('ONNX inference failed');
      },
    });

    const report = await Report.create({
      reporterId: new mongoose.Types.ObjectId(),
      itemName: 'Sony Headphones',
      category: 'Electronics',
      description: 'Black over-ear wireless headphones.',
      reportType: 'lost',
      location: 'Computer Science Lab B204',
      date: '2026-12-18',
      approximateTime: '11:00',
      status: 'Open',
    });

    const res = await matchingService.processReportMatching(report);
    assert.equal(res.status, 'failed');
    assert.equal(res.matchesCreated, 0);
    assert.equal(report.aiProcessingStatus, 'Failed');
    assert.ok(report.aiError.includes('ONNX inference failed'));
    assert.equal(store.matches.length, 0);
  });

  it('regenerates outdated legacy Ollama embeddings and caches current Transformers.js vectors', async () => {
    let embedCalls = 0;
    embeddingService.setEmbeddingAdapter({
      name: 'test-nomic-versioned-adapter',
      isConfigured: () => true,
      async embedBatch(texts) {
        embedCalls += 1;
        return texts.map((t) => {
          assert.ok(t.startsWith('search_document:') || t.startsWith('search_query:'));
          return VEC_LAPTOP_A;
        });
      },
    });

    // Legacy report with old Ollama 3-dim vector and empty embeddingVersion
    const legacyReport = await Report.create({
      reporterId: new mongoose.Types.ObjectId(),
      itemName: 'MacBook Pro 14"',
      category: 'Electronics',
      description: 'Lost MacBook Pro with legacy Ollama embedding.',
      reportType: 'lost',
      location: 'Main Library — 2nd Floor',
      date: '2026-12-18',
      approximateTime: '14:00',
      textEmbedding: [0.1, 0.2, 0.3],
      embeddingVersion: '',
      status: 'Open',
    });

    assert.equal(embeddingService.isReportEmbeddingCurrent(legacyReport), false);

    const vec = await embeddingService.ensureReportEmbedding(legacyReport);
    assert.equal(embedCalls, 1);
    assert.deepEqual(vec, VEC_LAPTOP_A);
    assert.equal(legacyReport.embeddingVersion, embeddingService.CURRENT_EMBEDDING_VERSION);
    assert.equal(embeddingService.isReportEmbeddingCurrent(legacyReport), true);

    // Calling ensureReportEmbedding again reuses stored vector without calling adapter
    const reused = await embeddingService.ensureReportEmbedding(legacyReport);
    assert.equal(embedCalls, 1);
    assert.deepEqual(reused, VEC_LAPTOP_A);

    // Calling generateEmbedding with same text hits in-memory cache
    await embeddingService.generateEmbedding(
      embeddingService.buildReportTextForEmbedding(legacyReport)
    );
    assert.equal(embedCalls, 1);
  });

  it('supports CLIP 512-dim embeddings, image-to-image, and image-to-text similarity', async () => {
    const vec512A = Array.from({ length: 512 }, (_, i) => (i === 0 ? 0.9 : 0.01));
    const vec512B = Array.from({ length: 512 }, (_, i) => (i === 0 ? 0.88 : 0.02));
    clipService.setClipAdapter({
      name: 'test-clip-512-adapter',
      isConfigured: () => true,
      async embedImage() {
        return vec512A;
      },
      async embedText() {
        return vec512B;
      },
    });

    const imgVec = await clipService.getImageEmbedding('https://cdn.example.com/item1.jpg');
    assert.equal(imgVec.length, 512);
    assert.ok(imgVec.every(Number.isFinite));

    const imgSim = await clipService.compareImages(
      'https://cdn.example.com/item1.jpg',
      'https://cdn.example.com/item2.jpg'
    );
    assert.equal(imgSim, 1);

    const crossSim = await clipService.compareImageToText(
      'https://cdn.example.com/item1.jpg',
      'Silver laptop'
    );
    assert.ok(crossSim > 0.9);
  });
});
