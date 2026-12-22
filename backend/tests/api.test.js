process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-campusconnect-secret-key';
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-key';
process.env.CLOUDINARY_API_SECRET = 'test-secret';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Writable } = require('node:stream');
const mongoose = require('mongoose');

const { cloudinary } = require('../config/cloudinary');
const User = require('../models/User');
const Report = require('../models/Report');
const Match = require('../models/Match');
const Claim = require('../models/Claim');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const { createApp } = require('../server');

let server;
let baseUrl;
const useLiveMongo = Boolean(process.env.MONGODB_URI);

cloudinary.uploader.upload_stream = function stubUploadStream(options, callback) {
  return new Writable({
    write(_chunk, _enc, next) {
      next();
    },
    final(next) {
      callback(null, {
        secure_url:
          'https://res.cloudinary.com/test-cloud/image/upload/v1/campusconnect/mock-item.png',
        public_id: 'campusconnect/mock-item',
      });
      next();
    },
  });
};

cloudinary.uploader.destroy = async function stubDestroy() {
  return { result: 'ok' };
};

function installOfflineMongooseStore() {
  const store = {
    users: [],
    reports: [],
    matches: [],
    claims: [],
    comments: [],
    notifications: [],
    logs: [],
  };

  const matchQuery = (doc, query = {}) => {
    for (const [k, v] of Object.entries(query)) {
      if (k === '$or') {
        const anyMatch = v.some((sub) => matchQuery(doc, sub));
        if (!anyMatch) return false;
        continue;
      }
      const docVal = doc[k];
      if (v && typeof v === 'object' && !(v instanceof mongoose.Types.ObjectId) && !(v instanceof RegExp)) {
        if (v.$in && !v.$in.map(String).includes(String(docVal))) return false;
        if (v.$ne !== undefined && String(docVal) === String(v.$ne)) return false;
        continue;
      }
      if (v instanceof RegExp) {
        if (!v.test(String(docVal || ''))) return false;
        continue;
      }
      if (String(docVal) !== String(v)) return false;
    }
    return true;
  };

  const wrapDoc = (Model, colName, raw) => {
    const doc = new Model(raw);
    doc._id = raw._id || new mongoose.Types.ObjectId();
    doc.createdAt = raw.createdAt || new Date();
    doc.updatedAt = raw.updatedAt || new Date();
    Object.assign(doc, raw);

    doc.save = async () => {
      doc.updatedAt = new Date();
      const idx = store[colName].findIndex((d) => String(d._id) === String(doc._id));
      const plain = { ...doc.toObject(), _id: doc._id, createdAt: doc.createdAt, updatedAt: doc.updatedAt };
      if (idx >= 0) store[colName][idx] = plain;
      else store[colName].push(plain);
      return doc;
    };

    doc.populate = async (spec) => {
      const specs = Array.isArray(spec) ? spec : [typeof spec === 'string' ? { path: spec } : spec];
      doc.$__populated = doc.$__populated || {};
      for (const s of specs) {
        const val = doc[s.path];
        if (!val) continue;
        if (s.path === 'reporterId' || s.path === 'claimantId' || s.path === 'userId' || s.path === 'adminId') {
          const u = store.users.find((x) => String(x._id) === String(val._id || val));
          if (u) {
            const safe = { _id: u._id, name: u.name, email: u.email, role: u.role, studentId: u.studentId, department: u.department };
            doc.$__populated[s.path] = safe;
            doc[s.path] = safe;
          }
        } else if (s.path === 'reportId' || s.path === 'lostReportId' || s.path === 'foundReportId') {
          const r = store.reports.find((x) => String(x._id) === String(val._id || val));
          if (r) {
            doc.$__populated[s.path] = { ...r };
            doc[s.path] = { ...r };
          }
        }
      }
      return doc;
    };

    const origToObject = doc.toObject.bind(doc);
    doc.toObject = (opts) => {
      const obj = origToObject(opts);
      if (doc.$__populated) {
        for (const [k, v] of Object.entries(doc.$__populated)) {
          obj[k] = v;
        }
      }
      return obj;
    };
    doc.toJSON = doc.toObject;

    return doc;
  };

  const makeQuery = (Model, colName, filter = {}) => {
    let sortSpec = null;
    let skipNum = 0;
    let limitNum = Infinity;
    const populates = [];

    const execute = async () => {
      let rows = store[colName].filter((d) => matchQuery(d, filter));
      if (sortSpec?.createdAt === -1) {
        rows = [...rows].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      } else if (sortSpec?.createdAt === 1) {
        rows = [...rows].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      } else if (sortSpec?.views === -1) {
        rows = [...rows].sort((a, b) => (b.views || 0) - (a.views || 0));
      }
      rows = rows.slice(skipNum, skipNum + limitNum);
      const wrapped = rows.map((r) => wrapDoc(Model, colName, r));
      for (const w of wrapped) {
        for (const p of populates) await w.populate(p);
      }
      return wrapped;
    };

    const q = {
      populate(path, select) {
        populates.push(typeof path === 'string' ? { path, select } : path);
        return q;
      },
      sort(s) {
        sortSpec = s;
        return q;
      },
      skip(n) {
        skipNum = n;
        return q;
      },
      limit(n) {
        limitNum = n;
        return q;
      },
      lean() {
        return q;
      },
      select() {
        return q;
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };
    return q;
  };

  const makeSingleQuery = (Model, colName, resolver) => {
    const populates = [];
    const exec = async () => {
      const raw = await resolver();
      if (!raw) return null;
      const w = wrapDoc(Model, colName, raw);
      for (const p of populates) await w.populate(p);
      return w;
    };
    const q = {
      populate(path, select) {
        populates.push(typeof path === 'string' ? { path, select } : path);
        return q;
      },
      select() {
        return q;
      },
      then(resolve, reject) {
        return exec().then(resolve, reject);
      },
    };
    return q;
  };

  const patchModel = (Model, colName) => {
    Model.create = async (data) => {
      const doc = wrapDoc(Model, colName, data);
      await doc.validate();
      await doc.save();
      return doc;
    };
    Model.find = (filter = {}) => makeQuery(Model, colName, filter);
    Model.findOne = (filter = {}) =>
      makeSingleQuery(Model, colName, () => store[colName].find((d) => matchQuery(d, filter)) || null);
    Model.findById = (id) =>
      makeSingleQuery(Model, colName, () => store[colName].find((d) => String(d._id) === String(id)) || null);
    Model.findByIdAndUpdate = (id, update) =>
      makeSingleQuery(Model, colName, () => {
        const idx = store[colName].findIndex((d) => String(d._id) === String(id));
        if (idx < 0) return null;
        const curr = { ...store[colName][idx] };
        if (update.$set) Object.assign(curr, update.$set);
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) curr[k] = (curr[k] || 0) + v;
        }
        for (const [k, v] of Object.entries(update)) {
          if (!k.startsWith('$')) curr[k] = v;
        }
        curr.updatedAt = new Date();
        store[colName][idx] = curr;
        return curr;
      });
    Model.findOneAndUpdate = (filter, update) =>
      makeSingleQuery(Model, colName, () => {
        const idx = store[colName].findIndex((d) => matchQuery(d, filter));
        if (idx < 0) return null;
        const curr = { ...store[colName][idx], ...update, updatedAt: new Date() };
        store[colName][idx] = curr;
        return curr;
      });
    Model.updateMany = async (filter, update) => {
      for (const row of store[colName]) {
        if (matchQuery(row, filter) && update.$set) Object.assign(row, update.$set);
      }
      return { modifiedCount: store[colName].length };
    };
    Model.deleteOne = async (filter) => {
      const idx = store[colName].findIndex((d) => matchQuery(d, filter));
      if (idx >= 0) store[colName].splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    };
    Model.deleteMany = async (filter) => {
      store[colName] = store[colName].filter((d) => !matchQuery(d, filter));
      return { acknowledged: true };
    };
    Model.countDocuments = async (filter = {}) =>
      store[colName].filter((d) => matchQuery(d, filter)).length;
    Model.aggregate = async () => [];
  };

  patchModel(User, 'users');
  patchModel(Report, 'reports');
  patchModel(Match, 'matches');
  patchModel(Claim, 'claims');
  patchModel(Comment, 'comments');
  patchModel(Notification, 'notifications');
  patchModel(ActivityLog, 'logs');
}

function extractCookies(res) {
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const jar = {};
  for (const line of setCookie) {
    const [pair] = line.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return { rawLines: setCookie, jar };
}

async function apiFetch(path, { method = 'GET', token, cookie, csrfToken, body, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (cookie) finalHeaders.Cookie = cookie;
  if (csrfToken) finalHeaders['X-CSRF-Token'] = csrfToken;
  if (body && !(body instanceof FormData) && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
  });

  const data = await res.json();
  return { status: res.status, data, cookies: extractCookies(res) };
}

describe('CampusConnect AI Task 3 User & Cookie/CSRF API Verification', () => {
  let studentCookie;
  let studentCsrf;
  let otherStudentToken;
  let adminToken;
  let foundReportId;
  let lostReportId;
  let claimId;
  let commentId;

  before(async () => {
    if (useLiveMongo) {
      await mongoose.connect(process.env.MONGODB_URI);
    } else {
      installOfflineMongooseStore();
    }

    const bcrypt = require('bcryptjs');
    const adminHash = await bcrypt.hash('Admin@2026!', 10);
    await User.create({
      name: 'Dr. Priya Nair',
      email: 'admin@campus.edu',
      passwordHash: adminHash,
      studentId: 'STAFF-0042',
      department: 'Campus Safety',
      role: 'admin',
      accountStatus: 'Active',
    });

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (useLiveMongo) await mongoose.disconnect();
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('issues HttpOnly cookie + CSRF token on login/register and blocks CSRF-less mutations', async () => {
    const regRes = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Aarav Mehta',
        email: 'aarav@campus.edu',
        password: 'password123',
        studentId: 'CC-2026-4812',
        department: 'Computer Science',
        role: 'admin',
      },
    });

    assert.equal(regRes.status, 201);
    assert.equal(regRes.data.user.role, 'user');
    assert.ok(regRes.cookies.jar.cc_token);
    assert.ok(regRes.cookies.jar.cc_csrf);
    assert.ok(regRes.cookies.rawLines.some((l) => l.includes('cc_token=') && l.includes('HttpOnly')));

    studentCookie = `cc_token=${regRes.cookies.jar.cc_token}; cc_csrf=${regRes.cookies.jar.cc_csrf}`;
    studentCsrf = regRes.cookies.jar.cc_csrf;

    // Cookie-authenticated GET /api/auth/me works
    const me = await apiFetch('/api/auth/me', { cookie: studentCookie });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'aarav@campus.edu');

    // Cookie-authenticated POST without X-CSRF-Token is blocked with 403
    const csrfBlocked = await apiFetch('/api/users/profile', {
      method: 'PUT',
      cookie: studentCookie,
      body: { department: 'Hacked' },
    });
    assert.equal(csrfBlocked.status, 403);

    // Cookie-authenticated PUT with valid X-CSRF-Token succeeds
    const profileOk = await apiFetch('/api/users/profile', {
      method: 'PUT',
      cookie: studentCookie,
      csrfToken: studentCsrf,
      body: { course: 'B.Tech CS', semester: '6' },
    });
    assert.equal(profileOk.status, 200);
    assert.equal(profileOk.data.user.course, 'B.Tech CS');

    const otherReg = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Maya Lin',
        email: 'maya@campus.edu',
        password: 'password123',
        studentId: 'CC-2026-3109',
        department: 'Mechanical Engineering',
      },
    });
    assert.equal(otherReg.status, 201);
    otherStudentToken = otherReg.data.token;

    const adminLogin = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@campus.edu', password: 'Admin@2026!' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
  });

  it('creates reports, enforces backend search/filter/pagination, and protects private student info', async () => {
    const lostRes = await apiFetch('/api/reports/lost', {
      method: 'POST',
      cookie: studentCookie,
      csrfToken: studentCsrf,
      body: {
        itemName: 'MacBook Pro 14"',
        category: 'Electronics',
        description: 'Space gray laptop in charcoal sleeve near window seats.',
        location: 'Main Library — 2nd Floor',
        date: '2026-12-05',
        approximateTime: '15:30',
      },
    });
    assert.equal(lostRes.status, 201);
    lostReportId = lostRes.data.report._id;

    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const form = new FormData();
    form.append('itemName', 'Found Apple Laptop');
    form.append('category', 'Electronics');
    form.append('description', 'Found 14-inch MacBook inside dark sleeve on table 14.');
    form.append('location', 'Main Library — 2nd Floor');
    form.append('date', '2026-12-05');
    form.append('approximateTime', '16:15');
    form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'laptop.png');

    const foundRes = await apiFetch('/api/reports/found', {
      method: 'POST',
      token: otherStudentToken,
      body: form,
    });
    assert.equal(foundRes.status, 201);
    foundReportId = foundRes.data.report._id;

    // Non-owner inspecting found report does NOT receive reporter email or studentId
    const publicDetail = await apiFetch(`/api/reports/${foundReportId}`, { cookie: studentCookie });
    assert.equal(publicDetail.status, 200);
    assert.equal(publicDetail.data.report.reporterId.name, 'Maya Lin');
    assert.equal(publicDetail.data.report.reporterId.email, undefined);
    assert.equal(publicDetail.data.report.reporterId.studentId, undefined);

    // Backend filtered + paginated query
    const browseRes = await apiFetch('/api/reports?type=found&q=MacBook&sort=newest&page=1&limit=6', {
      cookie: studentCookie,
    });
    assert.equal(browseRes.status, 200);
    assert.equal(browseRes.data.reports.length, 1);
    assert.equal(browseRes.data.total, 1);
  });

  it('submits claims with identifyingDetails + proofImages and restricts review to admins', async () => {
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const form = new FormData();
    form.append('reportId', foundReportId);
    form.append('explanation', 'Left it on table 14 during study group.');
    form.append('identifyingDetails', 'Serial ends in K9P2 with AI lab sticker.');
    form.append('proofImages', new Blob([pngBytes], { type: 'image/png' }), 'receipt.png');

    const claimRes = await apiFetch('/api/claims', {
      method: 'POST',
      cookie: studentCookie,
      csrfToken: studentCsrf,
      body: form,
    });
    assert.equal(claimRes.status, 201);
    assert.equal(claimRes.data.claim.identifyingDetails, 'Serial ends in K9P2 with AI lab sticker.');
    assert.equal(claimRes.data.claim.proofImages.length, 1);
    claimId = claimRes.data.claim._id;

    // Student cannot approve claim
    const studentApprove = await apiFetch(`/api/claims/${claimId}/review`, {
      method: 'PUT',
      cookie: studentCookie,
      csrfToken: studentCsrf,
      body: { status: 'Approved' },
    });
    assert.equal(studentApprove.status, 403);

    // Admin sets Under Review, Approved (NOT yet recovered), then Completed with handoverVerified: true
    const underReview = await apiFetch(`/api/claims/${claimId}/review`, {
      method: 'PUT',
      token: adminToken,
      body: { status: 'Under Review' },
    });
    assert.equal(underReview.status, 200);
    assert.equal(underReview.data.claim.status, 'Under Review');

    const approved = await apiFetch(`/api/claims/${claimId}/review`, {
      method: 'PUT',
      token: adminToken,
      body: { status: 'Approved', adminNotes: 'Approved for desk pickup.' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.claim.status, 'Approved');
    assert.equal(approved.data.claim.handoverVerified, false);
    assert.equal(approved.data.claim.reportId.status, 'Claim Pending');

    const completed = await apiFetch(`/api/claims/${claimId}/review`, {
      method: 'PUT',
      token: adminToken,
      body: { status: 'Completed', handoverVerified: true, adminNotes: 'Verified at desk.' },
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.claim.status, 'Completed');
    assert.equal(completed.data.claim.handoverVerified, true);
    assert.equal(completed.data.claim.reportId.status, 'Recovered');
  });

  it('prevents editing/deleting reports when status is Claim Pending/Recovered', async () => {
    const blockedDelete = await apiFetch(`/api/reports/${foundReportId}`, {
      method: 'DELETE',
      token: otherStudentToken,
    });
    assert.equal(blockedDelete.status, 400);
  });

  it('supports @mention notifications, content flagging, and real user dashboard stats', async () => {
    const commentRes = await apiFetch('/api/comments', {
      method: 'POST',
      token: otherStudentToken,
      body: {
        reportId: lostReportId,
        content: 'Hey @aarav, check the circulation desk!',
      },
    });
    assert.equal(commentRes.status, 201);
    assert.deepEqual(commentRes.data.comment.mentions, ['aarav']);
    commentId = commentRes.data.comment._id;

    const flagCmt = await apiFetch(`/api/comments/${commentId}/report`, {
      method: 'POST',
      cookie: studentCookie,
      csrfToken: studentCsrf,
      body: { reason: 'Testing moderation flag' },
    });
    assert.equal(flagCmt.status, 200);
    assert.equal(flagCmt.data.comment.status, 'Flagged');

    const dashRes = await apiFetch('/api/users/dashboard', { cookie: studentCookie });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.stats.totalLost, 1);
    assert.equal(dashRes.data.stats.totalFound, 1);
    assert.equal(dashRes.data.stats.recoveredItems, 1);
    assert.ok(dashRes.data.recentNotifications.length >= 2);
  });
});
