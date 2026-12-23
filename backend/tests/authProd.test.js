process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'prod-test-secret-for-auth-verification-only';
process.env.CLIENT_URL = 'https://campusconnect-frontend-tau.vercel.app/';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const User = require('../models/User');
const Report = require('../models/Report');
const Claim = require('../models/Claim');
const Match = require('../models/Match');
const ActivityLog = require('../models/ActivityLog');
const { createApp } = require('../server');

function installAuthTestStore() {
  const store = { users: [], reports: [], claims: [], matches: [], logs: [] };

  const matchQuery = (doc, query = {}) => {
    for (const [k, v] of Object.entries(query)) {
      if (v && typeof v === 'object' && !(v instanceof mongoose.Types.ObjectId)) {
        if (v.$in && !v.$in.map(String).includes(String(doc[k]))) return false;
        if (v.$ne !== undefined && String(doc[k]) === String(v.$ne)) return false;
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
    doc.populate = async () => doc;
    return doc;
  };

  const makeQuery = (Model, col, filter = {}) => {
    const q = {
      populate() { return q; },
      sort() { return q; },
      skip() { return q; },
      limit() { return q; },
      lean() { return q; },
      select() { return q; },
      then(res, rej) {
        const rows = store[col].filter((d) => matchQuery(d, filter)).map((r) => wrap(Model, col, r));
        return Promise.resolve(rows).then(res, rej);
      },
    };
    return q;
  };

  const makeSingle = (Model, col, resolver) => {
    const q = {
      populate() { return q; },
      select() { return q; },
      then(res, rej) {
        return Promise.resolve(resolver()).then((r) => (r ? wrap(Model, col, r) : null)).then(res, rej);
      },
    };
    return q;
  };

  const patch = (Model, col) => {
    Model.create = async (data) => {
      const doc = wrap(Model, col, data);
      await doc.save();
      return doc;
    };
    Model.find = (filter = {}) => makeQuery(Model, col, filter);
    Model.findOne = (filter = {}) =>
      makeSingle(Model, col, () => store[col].find((d) => matchQuery(d, filter)) || null);
    Model.findById = (id) =>
      makeSingle(Model, col, () => store[col].find((d) => String(d._id) === String(id)) || null);
    Model.findByIdAndUpdate = (id, update) =>
      makeSingle(Model, col, () => {
        const idx = store[col].findIndex((d) => String(d._id) === String(id));
        if (idx < 0) return null;
        const curr = { ...store[col][idx], ...(update.$set || update), updatedAt: new Date() };
        store[col][idx] = curr;
        return curr;
      });
    Model.countDocuments = async (filter = {}) =>
      store[col].filter((d) => matchQuery(d, filter)).length;
  };

  patch(User, 'users');
  patch(Report, 'reports');
  patch(Claim, 'claims');
  patch(Match, 'matches');
  patch(ActivityLog, 'logs');
  return store;
}

/**
 * Dispatches an in-memory HTTP request directly through Express without binding a TCP port.
 */
function dispatchApp(app, { method = 'GET', url, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { ...headers };

    let rawBody = '';
    if (body !== undefined) {
      rawBody = typeof body === 'string' ? body : JSON.stringify(body);
      req.headers['content-type'] = req.headers['content-type'] || 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(rawBody));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };
    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = text;
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        data: json,
      });
      return origEnd(chunk, encoding, cb);
    };

    app(req, res, reject);
    if (rawBody) req.push(rawBody);
    req.push(null);
  });
}

function parseSetCookies(setCookieHeader = []) {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader].filter(Boolean);
  const jar = {};
  for (const line of list) {
    const [pair] = line.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return { lines: list, jar };
}

describe('CampusConnect Production Auth, Cross-Origin Cookie, CSRF & CORS Verification', () => {
  const VERCEL_ORIGIN = 'https://campusconnect-frontend-tau.vercel.app';
  let app;
  let userCookie;
  let userCsrf;
  let adminCookie;
  let adminCsrf;

  before(async () => {
    installAuthTestStore();
    const userHash = await bcrypt.hash('student123', 10);
    const adminHash = await bcrypt.hash('admin123', 10);

    await User.create({
      name: 'Student One',
      email: 'student@campus.edu',
      passwordHash: userHash,
      role: 'user',
      accountStatus: 'Active',
    });

    await User.create({
      name: 'Admin',
      email: 'admin@123gmail.com',
      passwordHash: adminHash,
      role: 'admin',
      accountStatus: 'Active',
    });

    app = createApp();
  });

  after(() => {
    delete process.env.CLIENT_URL;
  });

  it('rejects disallowed CORS origins with 403 (never 500) and allows Vercel origin despite trailing slash in CLIENT_URL', async () => {
    const blocked = await dispatchApp(app, {
      method: 'GET',
      url: '/api/auth/csrf-token',
      headers: { origin: 'https://evil-site.example.com' },
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.success, false);

    const allowed = await dispatchApp(app, {
      method: 'GET',
      url: '/api/auth/csrf-token',
      headers: { origin: VERCEL_ORIGIN },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], VERCEL_ORIGIN);
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');
  });

  it('returns 401 on GET /api/auth/me without login and on invalid JWT token (never 500)', async () => {
    const unauth = await dispatchApp(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { origin: VERCEL_ORIGIN },
    });
    assert.equal(unauth.status, 401);

    const badToken = await dispatchApp(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: {
        origin: VERCEL_ORIGIN,
        cookie: 'cc_token=invalid.jwt.token',
      },
    });
    assert.equal(badToken.status, 401);
  });

  it('returns 401 on invalid login credentials', async () => {
    const res = await dispatchApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: VERCEL_ORIGIN },
      body: { email: 'admin@123gmail.com', password: 'wrongpassword' },
    });
    assert.equal(res.status, 401);
    assert.equal(res.data.success, false);
  });

  it('issues SameSite=None; Secure; HttpOnly cookies on valid login and restores session on /api/auth/me', async () => {
    const loginRes = await dispatchApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: VERCEL_ORIGIN },
      body: { email: 'student@campus.edu', password: 'student123' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.user.role, 'user');
    assert.ok(loginRes.data.csrfToken);

    const cookies = parseSetCookies(loginRes.headers['set-cookie']);
    assert.ok(cookies.jar.cc_token);
    assert.ok(cookies.jar.cc_csrf);
    const tokenCookieLine = cookies.lines.find((l) => l.startsWith('cc_token='));
    assert.ok(tokenCookieLine.includes('HttpOnly'));
    assert.ok(tokenCookieLine.includes('Secure'));
    assert.ok(tokenCookieLine.includes('SameSite=None'));

    userCookie = `cc_token=${cookies.jar.cc_token}; cc_csrf=${cookies.jar.cc_csrf}`;
    userCsrf = cookies.jar.cc_csrf;

    // Simulate browser refresh: GET /api/auth/me with cookie
    const meRes = await dispatchApp(app, {
      method: 'GET',
      url: '/api/auth/me',
      headers: { origin: VERCEL_ORIGIN, cookie: userCookie },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'student@campus.edu');
    assert.ok(meRes.data.csrfToken);
  });

  it('enforces CSRF on cookie-authenticated mutations and blocks normal users from admin routes', async () => {
    // Protected GET works with cookie
    const reportsRes = await dispatchApp(app, {
      method: 'GET',
      url: '/api/reports',
      headers: { origin: VERCEL_ORIGIN, cookie: userCookie },
    });
    assert.equal(reportsRes.status, 200);

    // Mutation without X-CSRF-Token is rejected (403)
    const missingCsrf = await dispatchApp(app, {
      method: 'PUT',
      url: '/api/users/profile',
      headers: { origin: VERCEL_ORIGIN, cookie: userCookie },
      body: { department: 'CS' },
    });
    assert.equal(missingCsrf.status, 403);

    // Mutation with X-CSRF-Token succeeds (200)
    const validCsrf = await dispatchApp(app, {
      method: 'PUT',
      url: '/api/users/profile',
      headers: {
        origin: VERCEL_ORIGIN,
        cookie: userCookie,
        'x-csrf-token': userCsrf,
      },
      body: { department: 'CS' },
    });
    assert.equal(validCsrf.status, 200);

    // Normal user blocked from admin endpoint (403)
    const adminBlocked = await dispatchApp(app, {
      method: 'GET',
      url: '/api/admin/dashboard',
      headers: { origin: VERCEL_ORIGIN, cookie: userCookie },
    });
    assert.equal(adminBlocked.status, 403);
  });

  it('authenticates admin user and allows admin routes, then clears cookies on logout', async () => {
    const adminLogin = await dispatchApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: VERCEL_ORIGIN },
      body: { email: 'admin@123gmail.com', password: 'admin123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');

    const cookies = parseSetCookies(adminLogin.headers['set-cookie']);
    adminCookie = `cc_token=${cookies.jar.cc_token}; cc_csrf=${cookies.jar.cc_csrf}`;
    adminCsrf = cookies.jar.cc_csrf;

    const adminDash = await dispatchApp(app, {
      method: 'GET',
      url: '/api/admin/dashboard',
      headers: { origin: VERCEL_ORIGIN, cookie: adminCookie },
    });
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.data.success, true);

    const logoutRes = await dispatchApp(app, {
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        origin: VERCEL_ORIGIN,
        cookie: adminCookie,
        'x-csrf-token': adminCsrf,
      },
    });
    assert.equal(logoutRes.status, 200);
    const cleared = parseSetCookies(logoutRes.headers['set-cookie']);
    assert.ok(cleared.lines.some((l) => l.includes('cc_token=;') && l.includes('SameSite=None')));
  });
});
