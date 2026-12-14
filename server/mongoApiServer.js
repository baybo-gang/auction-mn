const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('node:crypto');
const { validateBid } = require('../src/utils/auctionRules.cjs');
const { canReadProduct, paymentLinkError, productValidationError, validateProductUpdate, validateStateWrite, refundCancelledDeposits } = require('./phase1Security.cjs');
const {
  EMAIL_CODE_MAX_ATTEMPTS,
  createEmailCode,
  getCodeError,
  getResendError,
  normalizeEmail,
  normalizePhone,
  requiresVerifiedEmailForStateChange,
  validateNewPassword,
  validateRegistration,
} = require('./authSecurity.cjs');
const { isEmailDeliveryConfigured, sendEmailCode } = require('./emailDelivery.cjs');

function loadEnvFile(filename) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  content.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const sep = trimmed.indexOf('=');
    if (sep <= 0) return;
    const key = trimmed.slice(0, sep).trim();
    const rawVal = trimmed.slice(sep + 1).trim();
    const val =
      (rawVal.startsWith('"') && rawVal.endsWith('"')) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'"))
        ? rawVal.slice(1, -1)
        : rawVal;
    if (!(key in process.env)) process.env[key] = val;
  });
}

loadEnvFile('.env');
loadEnvFile('.env.local');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/auction_app';
const PORT = Number(process.env.API_SERVER_PORT || 3001);
function resolveSecret(name) {
  const value = process.env[name]?.trim();
  const looksLikePlaceholder = value && /(?:^replace_|example|your_secret|change_me|changeme)/i.test(value);
  if (value && value.length >= 32 && !(process.env.NODE_ENV === 'production' && looksLikePlaceholder)) return value;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`[config] ${name} must be set to a non-placeholder value of at least 32 characters in production.`);
  }
  if (value) throw new Error(`[config] ${name} must contain at least 32 characters.`);
  console.warn(`[config] ${name} is not set; a temporary development-only secret will be generated.`);
  return crypto.randomBytes(48).toString('hex');
}
const JWT_SECRET = resolveSecret('JWT_SECRET');
const JWT_REFRESH_SECRET = resolveSecret('JWT_REFRESH_SECRET');
const JWT_EXPIRES_IN = '7d';
const JWT_REFRESH_EXPIRES_IN = '30d';
const BCRYPT_ROUNDS = 10;
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '1mb';
const CORS_ORIGINS = new Set((process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));

// ── Mongoose schemas ──────────────────────────────────────────────────────────

const flexSchema = () =>
  new mongoose.Schema(
    { id: { type: String, required: true, unique: true }, data: mongoose.Schema.Types.Mixed },
    { versionKey: false }
  );

const metaSchema = new mongoose.Schema(
  { key: { type: String, required: true, unique: true }, value: String },
  { versionKey: false }
);

const Meta = mongoose.model('Meta', metaSchema);

const COLLECTION_MAP = {
  users: 'users',
  products: 'products',
  bids: 'bids',
  auctionRegistrations: 'auction_registrations',
  payments: 'payments',
  notifications: 'notifications',
  audits: 'audits',
  feedbacks: 'feedbacks',
  walletTopups: 'wallet_topups',
  walletTransactions: 'wallet_transactions',
  announcements: 'announcements',
  autoBids: 'autobids',
  questions: 'questions',
  sellerRatings: 'seller_ratings',
  priceAlerts: 'price_alerts',
};

const models = {};
for (const [stateKey, mongoName] of Object.entries(COLLECTION_MAP)) {
  models[stateKey] = mongoose.model(mongoName, flexSchema());
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function loadCollection(stateKey) {
  const docs = await models[stateKey].find({}).lean();
  return docs.map(d => d.data);
}

function isHashed(password) {
  return typeof password === 'string' && password.startsWith('$2');
}

async function hashPasswordIfPlain(password) {
  if (!password) return password;
  if (isHashed(password)) return password;
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

// Sync users preserving hashed passwords — strips password from client response
async function syncUsersCollection(items, actor = null) {
  if (!Array.isArray(items)) return;

  if (!actor) {
    const seededUsers = await Promise.all(items.map(async item => ({
      ...item,
      password: await hashPasswordIfPlain(item.password),
    })));
    await models.users.deleteMany({});
    if (seededUsers.length > 0) {
      await models.users.insertMany(seededUsers.map(item => ({ id: item.id, data: item })));
    }
    return;
  }

  const existingDocs = await models.users.find({}).lean();
  if (actor.role !== 'admin') {
    const ownItem = items.find(item => item?.id === actor.id);
    const ownDoc = existingDocs.find(doc => doc.id === actor.id);
    if (ownItem && ownDoc) {
      const profileFields = ['name', 'email', 'phone', 'address', 'avatarUrl', 'paymentProfile', 'savedProductIds'];
      const updates = Object.fromEntries(profileFields
        .filter(key => Object.prototype.hasOwnProperty.call(ownItem, key))
        .map(key => [`data.${key}`, ownItem[key]]));
      if (Object.keys(updates).length) {
        await models.users.updateOne({ id: actor.id }, { $set: updates });
      }
    }
    return;
  }

  const incomingById = new Map(items.filter(Boolean).map(item => [item.id, item]));
  const processed = await Promise.all(existingDocs.map(async doc => {
    const existing = doc.data || {};
    const incoming = incomingById.get(doc.id);
    if (!incoming) return existing;

    return { ...incoming, id: doc.id, password: existing.password };
  }));

  await models.users.deleteMany({});
  if (processed.length > 0) {
    await models.users.insertMany(processed.map(item => ({ id: item.id, data: item })));
  }
}

async function syncCollection(stateKey, items, actor = null) {
  if (!Array.isArray(items)) return;
  if (stateKey === 'users') return syncUsersCollection(items, actor);
  const Model = models[stateKey];
  if (stateKey === 'audits') {
    const existing = await Model.find({}).lean();
    const existingIds = new Set(existing.map(doc => doc.id));
    const additions = items.filter(item => item?.id && !existingIds.has(item.id));
    if (additions.length) await Model.insertMany(additions.map(item => ({ id: item.id, data: item })), { ordered: false });
    return;
  }
  if (actor && actor.role !== 'admin') {
    const existingDocs = await Model.find({}).lean();
    const existingById = new Map(existingDocs.map(doc => [doc.id, doc.data]));
    const ownProducts = await models.products.find({ 'data.ownerId': actor.id }).select({ id: 1 }).lean();
    const ownProductIds = new Set(ownProducts.map(doc => doc.id));
    const canWrite = item => {
      if (!item) return false;
      switch (stateKey) {
        case 'products': return item.ownerId === actor.id;
        case 'bids':
        case 'auctionRegistrations':
        case 'notifications':
        case 'feedbacks':
        case 'walletTopups':
        case 'walletTransactions':
        case 'autoBids':
        case 'priceAlerts': return item.userId === actor.id;
        case 'payments': return item.buyerId === actor.id || item.sellerId === actor.id;
        case 'audits': return item.actorId === actor.id;
        case 'questions': return item.userId === actor.id || ownProductIds.has(item.productId);
        case 'sellerRatings': return item.raterId === actor.id;
        default: return false;
      }
    };

    // Merge the caller's records into the snapshot. Filtered GET /api/state
    // responses must never make a normal user's save erase another user's data.
    const operations = [];
    for (const item of items.filter(canWrite)) {
      const existing = existingById.get(item.id);
      if (existing) {
        if (!canWrite(existing) || ['bids', 'audits', 'walletTransactions'].includes(stateKey)) continue;
        operations.push({ updateOne: { filter: { id: item.id }, update: { $set: { data: item } } } });
      } else {
        if (stateKey === 'walletTransactions' && existingDocs.some(doc =>
          doc.data?.userId === item.userId && doc.data?.type === item.type &&
          doc.data?.referenceId === item.referenceId && Number(doc.data?.amount) === Number(item.amount)
        )) continue;
        operations.push({ updateOne: { filter: { id: item.id }, update: { $setOnInsert: { id: item.id, data: item } }, upsert: true } });
      }
    }
    if (operations.length) await Model.bulkWrite(operations, { ordered: false });
    return;
  }
  await Model.deleteMany({});
  if (items.length > 0) {
    await Model.insertMany(items.map(item => ({ id: item.id, data: item })));
  }
}

async function saveFullState(state, actor = null) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    const error = new Error('Invalid state payload.');
    error.status = 400;
    error.code = 'INVALID_STATE';
    throw error;
  }
  let writeState = state;
  if (actor) {
    const previousState = {};
    await Promise.all(Object.keys(COLLECTION_MAP).map(async key => {
      previousState[key] = await loadCollection(key);
    }));
    const nextState = structuredClone(state);
    if (actor.role !== 'admin') {
      const currentActor = previousState.users.find(user => user.id === actor.id);
      if (currentActor?.emailVerified === false && requiresVerifiedEmailForStateChange(previousState, nextState, actor.id)) {
        const error = new Error('ACCOUNT_NOT_VERIFIED');
        error.status = 403;
        error.code = 'ACCOUNT_NOT_VERIFIED';
        throw error;
      }
      const protectedFields = {
        users: ['role', 'status', 'password', 'walletBalance'],
        products: ['status', 'currentPrice', 'winnerId', 'ownerId'],
        payments: ['status', 'paidAt', 'amount', 'totalAmount', 'depositAppliedAmount', 'dueAt', 'method', 'attempt', 'previousPaymentId', 'confirmedAt', 'expiredAt', 'paymentSource'],
        walletTopups: ['status'],
      };
      for (const [collection, fields] of Object.entries(protectedFields)) {
        const before = new Map((previousState[collection] || []).map(item => [item.id, item]));
        nextState[collection] = (nextState[collection] || []).map(item => {
          const old = before.get(item?.id);
          if (!old) return item;
          const owns = collection === 'users' ? item.id === actor.id
            : collection === 'products' ? old.ownerId === actor.id
              : collection === 'payments' ? old.buyerId === actor.id || old.sellerId === actor.id
                : old.userId === actor.id;
          if (!owns) return item;
          const merged = { ...item };
          for (const field of fields) {
            if (Object.prototype.hasOwnProperty.call(item, field) && JSON.stringify(item[field]) !== JSON.stringify(old[field])) {
              const attemptedValue = field === 'password' || field.startsWith('checkout') ? '[redacted]' : item[field];
              console.warn('PROTECTED_FIELD_IGNORED', JSON.stringify({ userId: actor.id, field: `${collection}.${field}`, attemptedValue }));
            }
            if (Object.prototype.hasOwnProperty.call(old, field)) merged[field] = old[field];
            else delete merged[field];
          }
          if (['payments', 'walletTopups'].includes(collection)) {
            const checkoutFields = new Set([...Object.keys(old), ...Object.keys(item)].filter(field => field.startsWith('checkout')));
            for (const field of checkoutFields) {
              if (field.startsWith('checkout') && Object.prototype.hasOwnProperty.call(item, field) && JSON.stringify(item[field]) !== JSON.stringify(old[field])) {
                console.warn('PROTECTED_FIELD_IGNORED', JSON.stringify({ userId: actor.id, field: `${collection}.${field}`, attemptedValue: '[redacted]' }));
              }
              if (Object.prototype.hasOwnProperty.call(old, field)) merged[field] = old[field];
              else delete merged[field];
            }
          }
          return merged;
        });
      }
    }
    const validationError = validateStateWrite({ previousState, nextState, actor });
    if (validationError) {
      const error = new Error(validationError.code);
      error.status = validationError.status;
      error.code = validationError.code;
      throw error;
    }
    writeState = nextState;
  }
  await Meta.updateOne(
    { key: 'session' },
    { $set: { value: JSON.stringify(state.session || { currentUserId: null }) } },
    { upsert: true }
  );
  await Promise.all(
    Object.keys(COLLECTION_MAP).map(key => syncCollection(key, writeState[key] || [], actor))
  );
}

function mapBylCheckout(checkout, fallback = {}) {
  return {
    id: checkout?.id != null ? String(checkout.id) : fallback.id != null ? String(fallback.id) : null,
    url: checkout?.url || fallback.url || null,
    status: checkout?.status || fallback.status || 'open',
    expiresAt: checkout?.expires_at || checkout?.expiresAt || fallback.expiresAt || null,
    provider: 'byl',
    method: 'hosted',
  };
}

async function callByl(pathname, method = 'GET', payload) {
  if (!process.env.BYL_PROJECT_ID || !process.env.BYL_TOKEN) {
    const error = new Error('BYL_NOT_CONFIGURED');
    error.status = 503;
    error.code = error.message;
    throw error;
  }
  const baseUrl = (process.env.BYL_API_BASE_URL || 'https://byl.mn').replace(/\/$/, '');
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.BYL_TOKEN}`, 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const responseText = await response.text();
  let result = {};
  try { result = responseText ? JSON.parse(responseText) : {}; } catch { result = {}; }
  if (!response.ok) {
    const error = new Error('BYL_REQUEST_FAILED');
    error.status = 502;
    error.code = error.message;
    throw error;
  }
  return result?.data || result;
}

async function findBylRecord(id) {
  const payment = await models.payments.findOne({ id }).lean();
  if (payment) return { kind: 'payment', doc: payment, data: payment.data };
  const topup = await models.walletTopups.findOne({ id }).lean();
  if (topup) return { kind: 'topup', doc: topup, data: topup.data };
  return null;
}

async function creditWalletTopupOnce(topup) {
  const creditKey = `byl-topup:${topup.id}`;
  const amount = Math.round(Number(topup.amount));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    const error = new Error('INVALID_PAYMENT_AMOUNT'); error.status = 400; error.code = error.message; throw error;
  }
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const userResult = await models.users.updateOne(
        { id: topup.userId, 'data.walletTopupCredits': { $ne: creditKey } },
        { $inc: { 'data.walletBalance': amount }, $addToSet: { 'data.walletTopupCredits': creditKey } },
        { session }
      );
      if (userResult.modifiedCount === 0 && !(await models.users.exists({ id: topup.userId, 'data.walletTopupCredits': creditKey }).session(session))) {
        const error = new Error('PAYMENT_USER_NOT_FOUND'); error.status = 404; error.code = error.message; throw error;
      }
      await models.walletTransactions.updateOne(
        { id: creditKey },
        { $setOnInsert: { id: creditKey, data: { id: creditKey, userId: topup.userId, type: 'topup', direction: 'credit', amount, referenceId: topup.id, createdAt: Date.now() } } },
        { upsert: true, session }
      );
      await models.walletTopups.updateOne(
        { id: topup.id, 'data.userId': topup.userId },
        { $set: { 'data.status': 'complete', 'data.completedAt': Date.now(), 'data.checkoutStatus': 'complete' } },
        { session }
      );
    });
  } finally { await session.endSession(); }
}

function stripPassword(user) {
  if (!user) return user;
  const { password, ...rest } = user;
  return rest;
}

function getApiError(err, fallback = 'INTERNAL_ERROR') {
  if (/Transaction numbers are only allowed|replica set member|replica set is not initialized/i.test(String(err?.message || ''))) {
    return { status: 503, code: 'TRANSACTIONS_REQUIRED' };
  }
  return { status: err?.status || 500, code: err?.code || err?.message || fallback };
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user.id, type: 'refresh', tokenVersion: Number(user.tokenVersion || 0) },
    JWT_REFRESH_SECRET,
    { expiresIn: JWT_REFRESH_EXPIRES_IN }
  );
}

function authResponse(user) {
  const safeUser = { ...stripPassword(user), emailVerified: user.emailVerified !== false };
  return {
    token: signToken(user),
    refreshToken: signRefreshToken(user),
    user: safeUser,
  };
}

// ── Middleware ────────────────────────────────────────────────────────────────

function requireAuth(roles = []) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Нэвтрэх шаардлагатай.' });
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = payload;
      if (roles.length && !roles.includes(payload.role)) {
        return res.status(403).json({ error: 'Хандах эрх байхгүй.' });
      }
      next();
    } catch {
      return res.status(401).json({ error: 'Токен хүчингүй эсвэл хугацаа дууссан.' });
    }
  };
}

function requireEmailVerified() {
  return async (req, res, next) => {
    if (req.user.role === 'admin') return next();
    try {
      const doc = await models.users.findOne({ id: req.user.id }).lean();
      if (!doc) return authError(res, 401, 'INVALID_CREDENTIALS');
      if (!isEmailVerified(doc.data)) return authError(res, 403, 'ACCOUNT_NOT_VERIFIED');
      next();
    } catch {
      authError(res, 500, 'UNKNOWN_ERROR');
    }
  };
}

function getOptionalAuthUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// ── Express app ───────────────────────────────────────────────────────────────

const app = express();
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    const isLocalDevelopmentOrigin =
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(?:localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
    if (!origin || CORS_ORIGINS.has(origin) || isLocalDevelopmentOrigin) return callback(null, true);
    const error = new Error('CORS_ORIGIN_DENIED');
    error.status = 403;
    error.code = 'CORS_ORIGIN_DENIED';
    return callback(error);
  },
  credentials: true,
}));
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use((err, _req, res, next) => {
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'BODY_TOO_LARGE' });
  if (err?.code === 'CORS_ORIGIN_DENIED') return res.status(403).json({ error: err.code });
  return next(err);
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  handler: (req, res) => {
    const resetAt = req.rateLimit?.resetTime?.getTime?.() || Date.now() + 15 * 60 * 1000;
    res.status(429).json({ error: 'RATE_LIMITED', retryAfterSeconds: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)) });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const failedLoginAttempts = new Map();

function isEmailVerified(user) {
  return user?.emailVerified !== false;
}

function authError(res, status, code, details = {}) {
  return res.status(status).json({ error: code, code, ...details });
}

async function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  const indexed = await models.users.findOne({ 'data.emailNormalized': normalizedEmail }).lean();
  if (indexed) return indexed;
  const allUsers = await models.users.find({}).lean();
  return allUsers.find(doc => normalizeEmail(doc.data?.email) === normalizedEmail) || null;
}

function loginAttemptKey(req, email) {
  return `${req.ip || 'unknown'}:${crypto.createHash('sha256').update(email).digest('hex')}`;
}

function getLoginLock(req, email) {
  const now = Date.now();
  const key = loginAttemptKey(req, email);
  const attempts = failedLoginAttempts.get(key) || [];
  const recentAttempts = attempts.filter(timestamp => now - timestamp < LOGIN_WINDOW_MS);
  if (recentAttempts.length) failedLoginAttempts.set(key, recentAttempts);
  else failedLoginAttempts.delete(key);
  if (recentAttempts.length < LOGIN_MAX_FAILURES) return null;
  return { key, retryAfterSeconds: Math.max(1, Math.ceil((recentAttempts[0] + LOGIN_WINDOW_MS - now) / 1000)) };
}

function recordFailedLogin(req, email) {
  const key = loginAttemptKey(req, email);
  const current = failedLoginAttempts.get(key) || [];
  const next = [...current.filter(timestamp => Date.now() - timestamp < LOGIN_WINDOW_MS), Date.now()];
  failedLoginAttempts.set(key, next);
  if (failedLoginAttempts.size > 10000) {
    for (const [attemptKey, timestamps] of failedLoginAttempts) {
      if (!timestamps.some(timestamp => Date.now() - timestamp < LOGIN_WINDOW_MS)) failedLoginAttempts.delete(attemptKey);
    }
  }
}

async function recordInvalidOtp(doc, purpose, record) {
  const attempts = Number(record.attempts || 0) + 1;
  const codePath = `data.${purpose}.codeHash`;
  const attemptPath = `data.${purpose}.attempts`;
  const set = { [attemptPath]: attempts };
  if (attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
    set[codePath] = null;
    set[`data.${purpose}.expiresAt`] = 0;
  }
  const result = await models.users.updateOne({ id: doc.id, [codePath]: record.codeHash }, { $set: set });
  return result.modifiedCount === 1 && attempts >= EMAIL_CODE_MAX_ATTEMPTS;
}

// ── Auth endpoints ────────────────────────────────────────────────────────────

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password, adminOnly } = req.body;
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !password) return authError(res, 400, 'INVALID_CREDENTIALS');
    const lock = getLoginLock(req, normalizedEmail);
    if (lock) return authError(res, 429, 'RATE_LIMITED', { retryAfterSeconds: lock.retryAfterSeconds });
    const doc = await findUserByEmail(normalizedEmail);
    const user = doc?.data;
    const match = user?.password ? await bcrypt.compare(String(password), user.password) : false;
    if (!match) {
      recordFailedLogin(req, normalizedEmail);
      return authError(res, 401, 'INVALID_CREDENTIALS');
    }
    failedLoginAttempts.delete(loginAttemptKey(req, normalizedEmail));
    if (user.status === 'suspended') return authError(res, 403, 'ACCOUNT_SUSPENDED');
    if (adminOnly && user.role !== 'admin') return authError(res, 403, 'UNKNOWN_ERROR');
    res.json(authResponse(user));
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;
    const validation = validateRegistration({ name, email, password, phone });
    if (validation.error) return authError(res, 400, validation.error);
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    if (process.env.NODE_ENV === 'production' && !emailDeliveryConfigured) {
      return authError(res, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    const all = await models.users.find({}).lean();
    if (all.some(doc => normalizeEmail(doc.data?.email) === validation.email)) return authError(res, 409, 'EMAIL_TAKEN');
    if (all.some(doc => normalizePhone(doc.data?.phone) === validation.phone)) return authError(res, 409, 'PHONE_TAKEN');

    const now = Date.now();
    const verification = {
      ...createEmailCode(now, JWT_SECRET),
      dailyCount: 1,
      dayStartedAt: now,
    };
    const hashedPassword = await bcrypt.hash(String(password), BCRYPT_ROUNDS);
    const newUser = {
      id: `user-${Math.random().toString(36).slice(2, 10)}`,
      role: 'user',
      name: validation.name,
      email: validation.email,
      emailNormalized: validation.email,
      emailVerified: false,
      password: hashedPassword,
      phone: validation.phone,
      phoneNormalized: validation.phone,
      address: String(address || '').trim(),
      paymentProfile: { provider: '', merchantCode: '', merchantName: '', phone: '', instructions: '' },
      walletBalance: 0,
      reputationScore: 40,
      status: 'active',
      createdAt: now,
      emailVerification: verification,
      tokenVersion: 0,
    };

    await models.users.create({ id: newUser.id, data: newUser });
    try {
      await sendEmailCode({ to: newUser.email, code: verification.code, purpose: 'verify_email' });
    } catch {
      await models.users.deleteOne({ id: newUser.id });
      return authError(res, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    const developmentCode = !emailDeliveryConfigured &&
      process.env.NODE_ENV === 'development' &&
      process.env.EXPOSE_DEV_EMAIL_CODES === 'true'
      ? verification.code
      : undefined;
    res.status(201).json({
      success: true,
      email: newUser.email,
      expiresAt: verification.expiresAt,
      ...(developmentCode ? { developmentCode } : {}),
    });
  } catch (error) {
    if (error?.code === 11000) return authError(res, 409, error.keyPattern?.['data.phoneNormalized'] ? 'PHONE_TAKEN' : 'EMAIL_TAKEN');
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/verify-email', authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const doc = await findUserByEmail(email);
    if (!doc) return authError(res, 400, 'OTP_INVALID');
    if (isEmailVerified(doc.data)) return res.json(authResponse(doc.data));
    const record = doc.data.emailVerification;
    const codeError = getCodeError({ code: req.body?.code, record, secret: JWT_SECRET });
    if (codeError) {
      if (codeError === 'OTP_INVALID') {
        const exhausted = await recordInvalidOtp(doc, 'emailVerification', record);
        return authError(res, 400, exhausted ? 'OTP_ATTEMPTS_EXCEEDED' : 'OTP_INVALID', {
          remainingAttempts: exhausted ? 0 : Math.max(0, EMAIL_CODE_MAX_ATTEMPTS - Number(record?.attempts || 0) - 1),
        });
      }
      return authError(res, 400, codeError);
    }
    const result = await models.users.updateOne(
      { id: doc.id, 'data.emailVerified': { $ne: true }, 'data.emailVerification.codeHash': record.codeHash },
      { $set: { 'data.emailVerified': true, 'data.emailVerification.codeHash': null, 'data.emailVerification.expiresAt': 0 } }
    );
    if (!result.modifiedCount) return authError(res, 409, 'OTP_INVALID');
    const verifiedUser = { ...doc.data, emailVerified: true, emailVerification: { ...record, codeHash: null, expiresAt: 0 } };
    res.json(authResponse(verifiedUser));
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/resend-code', authLimiter, async (req, res) => {
  try {
    const emailDeliveryConfigured = isEmailDeliveryConfigured();
    if (process.env.NODE_ENV === 'production' && !emailDeliveryConfigured) {
      return authError(res, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    const email = normalizeEmail(req.body?.email);
    const purpose = req.body?.purpose === 'password_reset' ? 'passwordReset' : 'emailVerification';
    const doc = await findUserByEmail(email);
    if (!doc || (purpose === 'emailVerification' && isEmailVerified(doc.data)) ||
        (purpose === 'passwordReset' && !doc.data.passwordReset?.codeHash)) {
      return res.json({ success: true });
    }
    const previous = doc.data[purpose] || {};
    const resendError = getResendError({ record: previous });
    if (resendError) {
      return authError(res, resendError === 'RATE_LIMITED' ? 429 : 429, resendError, { retryAfterSeconds: resendError === 'OTP_RESEND_TOO_SOON' ? 60 : 86400 });
    }
    const now = Date.now();
    const freshCode = createEmailCode(now, JWT_SECRET);
    const sameDay = previous.dayStartedAt && now - Number(previous.dayStartedAt) < 24 * 60 * 60 * 1000;
    const nextRecord = {
      ...freshCode,
      dailyCount: sameDay ? Number(previous.dailyCount || 0) + 1 : 1,
      dayStartedAt: sameDay ? Number(previous.dayStartedAt) : now,
    };
    const codePath = purpose === 'emailVerification' ? 'emailVerification' : 'passwordReset';
    await models.users.updateOne({ id: doc.id }, { $set: { [`data.${codePath}`]: nextRecord } });
    try {
      await sendEmailCode({ to: doc.data.email, code: freshCode.code, purpose: purpose === 'emailVerification' ? 'verify_email' : 'password_reset' });
    } catch {
      await models.users.updateOne({ id: doc.id, [`data.${codePath}.codeHash`]: freshCode.codeHash }, { $set: { [`data.${codePath}.codeHash`]: null } });
      return authError(res, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    const developmentCode = !emailDeliveryConfigured &&
      process.env.NODE_ENV === 'development' &&
      process.env.EXPOSE_DEV_EMAIL_CODES === 'true'
      ? freshCode.code
      : undefined;
    res.json({
      success: true,
      expiresAt: freshCode.expiresAt,
      ...(developmentCode ? { developmentCode } : {}),
    });
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/forgot-password', authLimiter, async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production' && !isEmailDeliveryConfigured()) {
      return authError(res, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    const startedAt = Date.now();
    const email = normalizeEmail(req.body?.email);
    const doc = await findUserByEmail(email);
    if (doc && isEmailVerified(doc.data)) {
      const previous = doc.data.passwordReset || {};
      if (!getResendError({ record: previous })) {
        const now = Date.now();
        const code = createEmailCode(now, JWT_SECRET);
        const sameDay = previous.dayStartedAt && now - Number(previous.dayStartedAt) < 24 * 60 * 60 * 1000;
        const resetRecord = {
          ...code,
          dailyCount: sameDay ? Number(previous.dailyCount || 0) + 1 : 1,
          dayStartedAt: sameDay ? Number(previous.dayStartedAt) : now,
        };
        await models.users.updateOne({ id: doc.id }, { $set: { 'data.passwordReset': resetRecord } });
        setImmediate(() => sendEmailCode({ to: doc.data.email, code: code.code, purpose: 'password_reset' }).catch(() => {
          models.users.updateOne({ id: doc.id, 'data.passwordReset.codeHash': code.codeHash }, { $set: { 'data.passwordReset.codeHash': null } }).catch(() => {});
        }));
      }
    }
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 250 - (Date.now() - startedAt))));
    res.json({ success: true, message: 'If the email is registered, a code has been sent.' });
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/verify-password-reset-code', authLimiter, async (req, res) => {
  try {
    const doc = await findUserByEmail(req.body?.email);
    if (!doc || !isEmailVerified(doc.data)) return authError(res, 400, 'OTP_INVALID');
    const record = doc.data.passwordReset;
    const codeError = getCodeError({ code: req.body?.code, record, secret: JWT_SECRET });
    if (codeError) {
      if (codeError === 'OTP_INVALID') {
        const exhausted = await recordInvalidOtp(doc, 'passwordReset', record);
        return authError(res, 400, exhausted ? 'OTP_ATTEMPTS_EXCEEDED' : 'OTP_INVALID', {
          remainingAttempts: exhausted ? 0 : Math.max(0, EMAIL_CODE_MAX_ATTEMPTS - Number(record?.attempts || 0) - 1),
        });
      }
      return authError(res, 400, codeError);
    }
    res.json({ success: true });
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

app.post('/api/auth/reset-password', authLimiter, async (req, res) => {
  try {
    const passwordIssue = validateNewPassword(req.body?.password);
    if (passwordIssue) return authError(res, 400, passwordIssue);
    const doc = await findUserByEmail(req.body?.email);
    if (!doc || !isEmailVerified(doc.data)) return authError(res, 400, 'OTP_INVALID');
    const record = doc.data.passwordReset;
    const codeError = getCodeError({ code: req.body?.code, record, secret: JWT_SECRET });
    if (codeError) {
      if (codeError === 'OTP_INVALID') {
        const exhausted = await recordInvalidOtp(doc, 'passwordReset', record);
        return authError(res, 400, exhausted ? 'OTP_ATTEMPTS_EXCEEDED' : 'OTP_INVALID');
      }
      return authError(res, 400, codeError);
    }
    const passwordHash = await bcrypt.hash(String(req.body.password), BCRYPT_ROUNDS);
    const result = await models.users.updateOne(
      { id: doc.id, 'data.passwordReset.codeHash': record.codeHash },
      {
        $set: { 'data.password': passwordHash, 'data.passwordReset.codeHash': null, 'data.passwordReset.expiresAt': 0 },
        $inc: { 'data.tokenVersion': 1 },
      }
    );
    if (!result.modifiedCount) return authError(res, 409, 'OTP_INVALID');
    res.json({ success: true });
  } catch {
    authError(res, 500, 'UNKNOWN_ERROR');
  }
});

// ── Public endpoints ──────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.get('/api/auth/me', requireAuth(), async (req, res) => {
  try {
    const doc = await models.users.findOne({ id: req.user.id }).lean();
    if (!doc || doc.data?.status === 'suspended') {
      return authError(res, 401, 'SESSION_EXPIRED');
    }
    res.json({ user: { ...stripPassword(doc.data), emailVerified: isEmailVerified(doc.data) } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return authError(res, 401, 'SESSION_EXPIRED');
    const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    if (payload.type !== 'refresh' || !payload.id) {
      return authError(res, 401, 'SESSION_EXPIRED');
    }
    const doc = await models.users.findOne({ id: payload.id }).lean();
    if (!doc || doc.data?.status === 'suspended') {
      return authError(res, 401, 'SESSION_EXPIRED');
    }
    if (Number(payload.tokenVersion || 0) !== Number(doc.data?.tokenVersion || 0)) {
      return authError(res, 401, 'SESSION_EXPIRED');
    }
    res.json(authResponse(doc.data));
  } catch {
    authError(res, 401, 'SESSION_EXPIRED');
  }
});

app.get('/api/meta/seeded', async (_req, res) => {
  try {
    const meta = await Meta.findOne({ key: 'seeded' }).lean();
    res.json({ seeded: meta?.value === '1' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Protected state endpoints ─────────────────────────────────────────────────

async function getVisibleState(req) {
    const sessionMeta = await Meta.findOne({ key: 'session' }).lean();
    const session = sessionMeta ? JSON.parse(sessionMeta.value) : { currentUserId: null };

    const [
      users, products, bids, auctionRegistrations, payments, notifications,
      audits, feedbacks, walletTopups, walletTransactions,
      announcements, autoBids, questions, sellerRatings, priceAlerts,
    ] = await Promise.all([
      loadCollection('users'),
      loadCollection('products'),
      loadCollection('bids'),
      loadCollection('auctionRegistrations'),
      loadCollection('payments'),
      loadCollection('notifications'),
      loadCollection('audits'),
      loadCollection('feedbacks'),
      loadCollection('walletTopups'),
      loadCollection('walletTransactions'),
      loadCollection('announcements'),
      loadCollection('autoBids'),
      loadCollection('questions'),
      loadCollection('sellerRatings'),
      loadCollection('priceAlerts'),
    ]);

    const requester = getOptionalAuthUser(req);
    const isAdmin = requester?.role === 'admin';
    const visibleUsers = users.map(user => {
      const cleanUser = stripPassword(user);
      if (requester?.id === user.id || isAdmin) return cleanUser;
      const { id, role, name, status, reputationScore, avatarUrl, createdAt } = cleanUser;
      return { id, role, name, status, reputationScore, avatarUrl, createdAt };
    });
    const publicProductStatuses = new Set(['scheduled', 'approved', 'ended', 'sold', 'expired', 'payment_expired']);
    const visibleProducts = products.filter(product =>
      isAdmin || product.ownerId === requester?.id || publicProductStatuses.has(product.status)
    );
    const visiblePayments = requester
      ? payments.filter(payment => isAdmin || payment.buyerId === requester.id || payment.sellerId === requester.id)
      : [];
    const visibleNotifications = requester
      ? notifications.filter(item => isAdmin || item.userId === requester.id)
      : [];
    const visibleRegistrations = requester
      ? auctionRegistrations.filter(item => isAdmin || item.userId === requester.id)
      : [];

    return {
      session,
      users: visibleUsers,
      products: visibleProducts,
      bids,
      auctionRegistrations: visibleRegistrations,
      payments: visiblePayments,
      notifications: visibleNotifications,
      audits: isAdmin ? audits : [],
      feedbacks: isAdmin ? feedbacks : [],
      walletTopups: requester ? walletTopups.filter(item => isAdmin || item.userId === requester.id) : [],
      walletTransactions: requester ? walletTransactions.filter(item => isAdmin || item.userId === requester.id) : [],
      announcements,
      autoBids: requester ? autoBids.filter(item => isAdmin || item.userId === requester.id) : [],
      questions,
      sellerRatings,
      priceAlerts: requester ? priceAlerts.filter(item => isAdmin || item.userId === requester.id) : [],
    };
}

app.get('/api/state', async (req, res) => {
  try {
    res.json(await getVisibleState(req));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/state', requireAuth(), async (req, res) => {
  try {
    await saveFullState(req.body, req.user);
    res.json({ success: true, state: await getVisibleState(req) });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.code || 'STATE_SAVE_FAILED' });
  }
});

app.post('/api/seed', async (req, res) => {
  try {
    if (process.env.NODE_ENV !== 'development' || process.env.SEED_DEMO !== 'true') {
      return res.status(403).json({ error: 'DEMO_SEED_DISABLED' });
    }
    const demoPassword = process.env.SEED_DEMO_PASSWORD;
    if (!demoPassword || demoPassword.length < 12) return res.status(503).json({ error: 'DEMO_SEED_PASSWORD_REQUIRED' });
    const seededMeta = await Meta.findOne({ key: 'seeded' }).lean();
    const existingUsers = await models.users.countDocuments();
    if (seededMeta?.value === '1' || existingUsers > 0) {
      return res.status(409).json({ error: 'Өгөгдлийн сан өмнө нь эхлүүлэгдсэн байна.' });
    }
    const demoState = {
      ...req.body,
      users: (req.body?.users || []).map(user => ({ ...user, password: demoPassword })),
    };
    await saveFullState(demoState);
    await Meta.updateOne({ key: 'seeded' }, { $set: { value: '1' } }, { upsert: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/reset', requireAuth(['admin']), async (_req, res) => {
  try {
    await Promise.all(Object.values(models).map(m => m.deleteMany({})));
    await Meta.deleteMany({});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auctions/:productId/join', requireAuth(), requireEmailVerified(), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    if (req.user.role !== 'user') return res.status(403).json({ error: 'USER_REQUIRED' });
    let result;
    await session.withTransaction(async () => {
      const [userDoc, productDoc, existing] = await Promise.all([
        models.users.findOne({ id: req.user.id }).session(session).lean(),
        models.products.findOne({ id: req.params.productId }).session(session).lean(),
        models.auctionRegistrations.findOne({ 'data.userId': req.user.id, 'data.productId': req.params.productId, 'data.status': { $in: ['active', 'applied'] } }).session(session).lean(),
      ]);
      if (!userDoc || userDoc.data?.status !== 'active') throw Object.assign(new Error('USER_NOT_ACTIVE'), { status: 403 });
      if (existing) { result = { user: stripPassword(userDoc.data), registration: existing.data }; return; }
      if (!productDoc) throw Object.assign(new Error('PRODUCT_NOT_FOUND'), { status: 404 });
      const product = productDoc.data;
      if (product.status !== 'approved') throw Object.assign(new Error('AUCTION_NOT_LIVE'), { status: 409 });
      if (Number(product.endAt) <= Date.now()) throw Object.assign(new Error('AUCTION_ENDED'), { status: 409 });
      if (product.ownerId === req.user.id) throw Object.assign(new Error('SELLER_CANNOT_JOIN'), { status: 403 });
      if (Number(userDoc.data.totalUnpaid || 0) >= 3) throw Object.assign(new Error('JOIN_RESTRICTED_UNPAID'), { status: 403 });
      const base = Number(product.currentPrice || product.startPrice) + Number(product.bidIncrement || 0);
      const deposit = Math.ceil(base * (Number(userDoc.data.totalUnpaid || 0) >= 1 ? 0.15 : 0.10));
      if (!Number.isSafeInteger(deposit) || deposit <= 0) throw Object.assign(new Error('INVALID_DEPOSIT'), { status: 400 });
      const debit = await models.users.updateOne(
        { id: req.user.id, 'data.status': 'active', 'data.walletBalance': { $gte: deposit } },
        { $inc: { 'data.walletBalance': -deposit }, $addToSet: { 'data.savedProductIds': product.id } },
        { session }
      );
      if (!debit.modifiedCount) throw Object.assign(new Error('INSUFFICIENT_BALANCE'), { status: 409 });
      const now = Date.now();
      const registration = { id: `auction-reg:${product.id}:${req.user.id}`, productId: product.id, userId: req.user.id, depositAmount: deposit, status: 'active', createdAt: now, settledAt: null, refundId: null, refundedAt: null };
      const walletTransaction = { id: `auction-deposit:${product.id}:${req.user.id}`, userId: req.user.id, type: 'auction_deposit', direction: 'debit', amount: deposit, referenceId: product.id, createdAt: now };
      await models.auctionRegistrations.create([{ id: registration.id, data: registration }], { session });
      await models.walletTransactions.create([{ id: walletTransaction.id, data: walletTransaction }], { session });
      const freshUser = await models.users.findOne({ id: req.user.id }).session(session).lean();
      result = { user: stripPassword(freshUser.data), registration, walletTransaction };
    });
    res.json(result);
  } catch (err) {
    const failure = getApiError(err, 'JOIN_FAILED');
    res.status(failure.status).json({ error: failure.code });
  } finally { await session.endSession(); }
});

app.post('/api/payments/:id/pay-with-wallet', requireAuth(), requireEmailVerified(), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const paymentDoc = await models.payments.findOne({ id: req.params.id }).session(session).lean();
      if (!paymentDoc) throw Object.assign(new Error('PAYMENT_NOT_FOUND'), { status: 404 });
      const payment = paymentDoc.data;
      if (payment.buyerId !== req.user.id && req.user.role !== 'admin') throw Object.assign(new Error('PAYMENT_FORBIDDEN'), { status: 403 });
      if (payment.status === 'paid' && payment.paymentSource === 'balance') {
        const userDoc = await models.users.findOne({ id: payment.buyerId }).session(session).lean();
        result = { user: stripPassword(userDoc.data), payment };
        return;
      }
      if (payment.status !== 'awaiting') throw Object.assign(new Error('PAYMENT_NOT_PAYABLE'), { status: 409 });
      if (Number(payment.dueAt || 0) > 0 && Number(payment.dueAt) <= Date.now()) throw Object.assign(new Error('PAYMENT_EXPIRED'), { status: 409 });
      const amount = Math.round(Number(payment.amount));
      if (!Number.isSafeInteger(amount) || amount <= 0) throw Object.assign(new Error('INVALID_PAYMENT_AMOUNT'), { status: 400 });
      const debit = await models.users.updateOne({ id: payment.buyerId, 'data.walletBalance': { $gte: amount } }, { $inc: { 'data.walletBalance': -amount, 'data.totalWins': 1, 'data.totalPaid': 1 } }, { session });
      if (!debit.modifiedCount) throw Object.assign(new Error('INSUFFICIENT_BALANCE'), { status: 409 });
      const now = Date.now();
      const paidPayment = { ...payment, status: 'paid', paidAt: now, paymentSource: 'balance' };
      await models.payments.updateOne({ id: payment.id, 'data.status': 'awaiting' }, { $set: { data: paidPayment } }, { session });
      const transactionId = `wallet-payment:${payment.id}`;
      const walletTransaction = { id: transactionId, userId: payment.buyerId, type: 'bid_payment', direction: 'debit', amount, referenceId: payment.id, createdAt: now };
      await models.walletTransactions.updateOne({ id: transactionId }, { $setOnInsert: { id: transactionId, data: walletTransaction } }, { upsert: true, session });
      const userDoc = await models.users.findOne({ id: payment.buyerId }).session(session).lean();
      result = { user: stripPassword(userDoc.data), payment: paidPayment, walletTransaction };
    });
    res.json(result);
  } catch (err) {
    const failure = getApiError(err, 'PAYMENT_FAILED');
    res.status(failure.status).json({ error: failure.code });
  } finally { await session.endSession(); }
});

app.post('/api/admin/products/:id/cancel', requireAuth(['admin']), async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const productDoc = await models.products.findOne({ id: req.params.id }).session(session).lean();
      if (!productDoc) throw Object.assign(new Error('PRODUCT_NOT_FOUND'), { status: 404 });
      const [registrations, transactions, users] = await Promise.all([
        models.auctionRegistrations.find({ 'data.productId': req.params.id }).session(session).lean(),
        models.walletTransactions.find({}).session(session).lean(),
        models.users.find({}).session(session).lean(),
      ]);
      const refunds = refundCancelledDeposits({ productId: req.params.id, registrations: registrations.map(doc => doc.data), walletTransactions: transactions.map(doc => doc.data) });
      const txnIds = new Set(transactions.map(doc => doc.id));
      for (const [userId, amount] of Object.entries(refunds.credits)) {
        await models.users.updateOne({ id: userId }, { $inc: { 'data.walletBalance': amount } }, { session });
      }
      for (const txn of refunds.walletTransactions.filter(item => !txnIds.has(item.id))) {
        await models.walletTransactions.create([{ id: txn.id, data: txn }], { session });
      }
      for (const registration of refunds.registrations.filter(item => item.productId === req.params.id)) {
        await models.auctionRegistrations.updateOne({ id: registration.id }, { $set: { data: registration } }, { session });
      }
      const cancelled = { ...productDoc.data, status: 'cancelled', cancelledAt: productDoc.data.cancelledAt || Date.now() };
      await models.products.updateOne({ id: req.params.id }, { $set: { data: cancelled } }, { session });
      await models.audits.updateOne({ id: `admin-cancel:${req.params.id}` }, { $setOnInsert: { id: `admin-cancel:${req.params.id}`, data: { id: `admin-cancel:${req.params.id}`, actorId: req.user.id, actorRole: 'admin', action: 'product_cancelled', targetType: 'product', targetId: req.params.id, description: 'Админ барааг цуцалж оролцогчдын барьцааг буцаасан.', createdAt: Date.now() } } }, { upsert: true, session });
      const freshUsers = await models.users.find({ id: { $in: [...new Set(refunds.registrations.filter(item => item.productId === req.params.id).map(item => item.userId))] } }).session(session).lean();
      result = { product: cancelled, users: freshUsers.map(doc => stripPassword(doc.data)), registrations: refunds.registrations.filter(item => item.productId === req.params.id), refunds: refunds.walletTransactions.filter(item => !txnIds.has(item.id)) };
    });
    res.json(result);
  } catch (err) {
    const failure = getApiError(err, 'CANCELLATION_FAILED');
    res.status(failure.status).json({ error: failure.code });
  } finally { await session.endSession(); }
});

// BYL checkout creation and status retrieval are authenticated server-to-server flows.
app.post('/api/payments/byl/checkouts', requireAuth(), requireEmailVerified(), async (req, res) => {
  try {
    const paymentId = String(req.body?.paymentId || '');
    const record = await findBylRecord(paymentId);
    if (!record) return res.status(404).json({ error: 'PAYMENT_NOT_FOUND' });
    const { data } = record;
    const isOwner = record.kind === 'payment' ? data.buyerId === req.user.id : data.userId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') return res.status(403).json({ error: 'PAYMENT_FORBIDDEN' });
    if (record.kind === 'payment' && data.status !== 'awaiting') return res.status(409).json({ error: 'PAYMENT_NOT_PAYABLE' });
    if (record.kind === 'payment' && Number(data.dueAt || 0) > 0 && Number(data.dueAt) <= Date.now()) return res.status(409).json({ error: 'PAYMENT_EXPIRED' });
    if (record.kind === 'topup' && !['pending', 'awaiting'].includes(data.status)) return res.status(409).json({ error: 'PAYMENT_NOT_PAYABLE' });
    if (data.checkoutId && !['expired'].includes(data.checkoutStatus)) {
      return res.json({ data: mapBylCheckout({ id: data.checkoutId, url: data.checkoutUrl, status: data.checkoutStatus || 'open', expires_at: data.checkoutExpiresAt }) });
    }
    const amount = Math.round(Number(data.amount));
    if (!Number.isSafeInteger(amount) || amount <= 0) return res.status(400).json({ error: 'INVALID_PAYMENT_AMOUNT' });
    const product = record.kind === 'payment' ? await models.products.findOne({ id: data.productId }).lean() : null;
    if (record.kind === 'payment' && !product) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });
    if (record.kind === 'payment') {
      const linkError = paymentLinkError(data, product.data, amount);
      if (linkError) return res.status(409).json({ error: linkError });
    }
    const user = await models.users.findOne({ id: req.user.id }).lean();
    const title = record.kind === 'payment' ? `Auction.mn — ${product.data?.title || 'Бараа'}` : 'Auction.mn — Хэтэвч цэнэглэлт';
    const checkout = await callByl(`/api/v1/projects/${process.env.BYL_PROJECT_ID}/checkouts`, 'POST', {
      client_reference_id: paymentId,
      customer_email: user?.data?.email,
      phone_number_collection: false,
      items: [{ quantity: 1, price_data: { unit_amount: amount, product_data: { name: title } } }],
    });
    const normalized = mapBylCheckout(checkout, { status: 'open' });
    if (!normalized.id || !normalized.url) return res.status(502).json({ error: 'BYL_INVALID_CHECKOUT_RESPONSE' });
    const Model = record.kind === 'payment' ? models.payments : models.walletTopups;
    await Model.updateOne({ id: paymentId }, { $set: { 'data.checkoutId': String(normalized.id), 'data.checkoutUrl': normalized.url, 'data.checkoutProvider': 'byl', 'data.checkoutStatus': normalized.status, 'data.checkoutExpiresAt': normalized.expiresAt } });
    res.json({ data: normalized });
  } catch (err) {
    const failure = getApiError(err, 'BYL_REQUEST_FAILED');
    if (failure.status === 500 && !err?.status) failure.status = 502;
    res.status(failure.status).json({ error: failure.code });
  }
});

app.get('/api/payments/byl/checkouts/:checkoutId', requireAuth(), async (req, res) => {
  try {
    const checkoutId = String(req.params.checkoutId || '');
    const paymentDoc = await models.payments.findOne({ 'data.checkoutId': checkoutId }).lean();
    const topupDoc = paymentDoc ? null : await models.walletTopups.findOne({ 'data.checkoutId': checkoutId }).lean();
    const record = paymentDoc ? { kind: 'payment', doc: paymentDoc, data: paymentDoc.data } : topupDoc ? { kind: 'topup', doc: topupDoc, data: topupDoc.data } : null;
    if (!record) return res.status(404).json({ error: 'CHECKOUT_NOT_FOUND' });
    const ownerId = record.kind === 'payment' ? record.data.buyerId : record.data.userId;
    if (ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'PAYMENT_FORBIDDEN' });
    if (record.kind === 'payment' && record.data.status === 'awaiting' && Number(record.data.dueAt || 0) > 0 && Number(record.data.dueAt) <= Date.now()) return res.status(409).json({ error: 'PAYMENT_EXPIRED' });
    const checkout = await callByl(`/api/v1/projects/${process.env.BYL_PROJECT_ID}/checkouts/${encodeURIComponent(checkoutId)}`);
    const expectedAmount = Math.round(Number(record.data.amount));
    const reportedAmount = Number(checkout.amount_total ?? checkout.amount_subtotal);
    if (String(checkout.client_reference_id) !== String(record.data.id) || !Number.isFinite(reportedAmount) || reportedAmount !== expectedAmount) {
      return res.status(409).json({ error: 'BYL_CHECKOUT_MISMATCH' });
    }
    const normalized = mapBylCheckout(checkout, { id: checkoutId });
    const Model = record.kind === 'payment' ? models.payments : models.walletTopups;
    await Model.updateOne({ id: record.data.id }, { $set: { 'data.checkoutStatus': normalized.status, 'data.checkoutLastCheckedAt': Date.now(), 'data.checkoutExpiresAt': normalized.expiresAt } });
    if (normalized.status === 'complete') {
      if (record.kind === 'payment') {
        await models.payments.updateOne({ id: record.data.id, 'data.status': 'awaiting', $or: [{ 'data.dueAt': { $gt: Date.now() } }, { 'data.dueAt': { $exists: false } }, { 'data.dueAt': null }] }, { $set: { 'data.status': 'paid', 'data.paidAt': record.data.paidAt || Date.now(), 'data.paymentSource': 'byl', 'data.checkoutStatus': 'complete' } });
      } else {
        await creditWalletTopupOnce(record.data);
      }
    }
    res.json({ data: normalized });
  } catch (err) {
    const failure = getApiError(err, 'BYL_REQUEST_FAILED');
    if (failure.status === 500 && !err?.status) failure.status = 502;
    res.status(failure.status).json({ error: failure.code });
  }
});

// ── Products CRUD ─────────────────────────────────────────────────────────────

app.get('/api/products', requireAuth(), async (_req, res) => {
  try {
    res.json(await loadCollection('products'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:id', requireAuth(), async (req, res) => {
  try {
    const doc = await models.products.findOne({ id: req.params.id }).lean();
    if (!doc) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });
    if (!canReadProduct(doc.data, req.user)) return res.status(403).json({ error: 'PRODUCT_FORBIDDEN' });
    res.json(doc.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', requireAuth(), requireEmailVerified(), async (req, res) => {
  try {
    const product = req.body || {};
    if (req.user.role !== 'admin' && product.ownerId && product.ownerId !== req.user.id) return res.status(403).json({ error: 'PRODUCT_FORBIDDEN' });
    const ownedProduct = {
      ...product,
      ownerId: req.user.role === 'admin' ? product.ownerId : req.user.id,
      status: req.user.role === 'admin' ? product.status : 'pending',
      ...(req.user.role !== 'admin' ? {
        currentPrice: Number(product.startPrice), winnerId: null, winnerConfirmed: false,
        paymentId: null, paymentDueAt: null, settledAt: null,
      } : {}),
    };
    const errorCode = productValidationError(ownedProduct);
    if (errorCode) return res.status(400).json({ error: errorCode });
    if (await models.products.exists({ id: ownedProduct.id })) return res.status(409).json({ error: 'PRODUCT_ALREADY_EXISTS' });
    await models.products.create({ id: ownedProduct.id, data: ownedProduct });
    res.status(201).json(ownedProduct);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', requireAuth(), requireEmailVerified(), async (req, res) => {
  try {
    const doc = await models.products.findOne({ id: req.params.id }).lean();
    if (!doc) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });
    const incoming = req.body || {};
    const participantCount = await models.auctionRegistrations.countDocuments({ 'data.productId': req.params.id, 'data.status': { $in: ['active', 'applied'] } });
    const validationError = validateProductUpdate({ ...doc.data, participantCount }, incoming, req.user);
    if (validationError) return res.status(validationError.status).json({ error: validationError.code });
    const updated = { ...doc.data, ...incoming, id: doc.id, ownerId: doc.data.ownerId };
    await models.products.updateOne({ id: req.params.id }, { $set: { data: updated } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users CRUD ────────────────────────────────────────────────────────────────

app.get('/api/users', requireAuth(['admin']), async (_req, res) => {
  try {
    const users = await loadCollection('users');
    res.json(users.map(stripPassword));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/users/:id', requireAuth(['admin']), async (req, res) => {
  try {
    const doc = await models.users.findOne({ id: req.params.id }).lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(stripPassword(doc.data));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function ensureAuthIndexes() {
  const users = await models.users.find({}).select({ id: 1, 'data.email': 1, 'data.phone': 1 }).lean();
  const seenEmails = new Set();
  const seenPhones = new Set();
  for (const doc of users) {
    const email = normalizeEmail(doc.data?.email);
    const phone = normalizePhone(doc.data?.phone);
    if (email && seenEmails.has(email)) throw new Error('Duplicate user email prevents auth index migration.');
    if (phone && seenPhones.has(phone)) throw new Error('Duplicate user phone prevents auth index migration.');
    if (email) seenEmails.add(email);
    if (phone) seenPhones.add(phone);
    if (email || phone) {
      await models.users.updateOne({ id: doc.id }, { $set: {
        ...(email ? { 'data.emailNormalized': email } : {}),
        ...(phone ? { 'data.phoneNormalized': phone } : {}),
      } });
    }
  }
  await models.users.collection.createIndex({ 'data.emailNormalized': 1 }, { unique: true, sparse: true, name: 'users_email_normalized_unique' });
  await models.users.collection.createIndex({ 'data.phoneNormalized': 1 }, { unique: true, sparse: true, name: 'users_phone_normalized_unique' });
}

// ── Start ─────────────────────────────────────────────────────────────────────

mongoose
  .connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    console.log('[MongoDB] Connected.');
    await ensureAuthIndexes();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[API] Server running on http://0.0.0.0:${PORT}`);
    });
  })
  .catch(err => {
    console.error('[MongoDB] Connection failed:', err.message);
    if (/ECONNREFUSED/.test(err.message)) {
      console.error('[MongoDB] Local MongoDB service is not running on port 27017. Start or install MongoDB Community Server, or update MONGODB_URI in .env.');
    }
    process.exit(1);
  });
