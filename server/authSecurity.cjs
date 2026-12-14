const crypto = require('node:crypto');

const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
const EMAIL_CODE_RESEND_MS = 60 * 1000;
const EMAIL_CODE_MAX_ATTEMPTS = 5;
const EMAIL_CODE_MAX_DAILY_SENDS = 10;

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 8) return `+976${digits}`;
  if (digits.length === 11 && digits.startsWith('976')) return `+${digits}`;
  return null;
}

function passwordError(value) {
  const password = String(value || '');
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)
    ? null
    : 'WEAK_PASSWORD';
}

function validateRegistration({ name, email, phone, password }) {
  const normalizedName = String(name || '').trim();
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  if (normalizedName.length < 2 || normalizedName.length > 40) return { error: 'INVALID_NAME' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return { error: 'INVALID_EMAIL' };
  if (!normalizedPhone) return { error: 'INVALID_PHONE' };
  const passwordIssue = passwordError(password);
  if (passwordIssue) return { error: passwordIssue };
  return { name: normalizedName, email: normalizedEmail, phone: normalizedPhone };
}

function validateNewPassword(value) {
  return passwordError(value);
}

function createEmailCode(now = Date.now(), secret = '') {
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    code,
    codeHash: hashEmailCode(code, secret),
    expiresAt: now + EMAIL_CODE_TTL_MS,
    sentAt: now,
    attempts: 0,
  };
}

function hashEmailCode(code, secret) {
  return crypto.createHmac('sha256', secret).update(String(code)).digest('hex');
}

function matchesEmailCode(code, expectedHash, secret) {
  if (!/^\d{6}$/.test(String(code || '')) || typeof expectedHash !== 'string') return false;
  const actual = Buffer.from(hashEmailCode(code, secret), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getCodeError({ code, record, now = Date.now(), secret = '' }) {
  if (!record?.codeHash || Number(record.expiresAt || 0) <= now) return 'OTP_EXPIRED';
  if (Number(record.attempts || 0) >= EMAIL_CODE_MAX_ATTEMPTS) return 'OTP_ATTEMPTS_EXCEEDED';
  if (!matchesEmailCode(code, record.codeHash, secret)) return 'OTP_INVALID';
  return null;
}

function getResendError({ record, now = Date.now() }) {
  const sentAt = Number(record?.sentAt || 0);
  if (sentAt && now - sentAt < EMAIL_CODE_RESEND_MS) return 'OTP_RESEND_TOO_SOON';
  const windowStartedAt = Number(record?.dayStartedAt || 0);
  const dailyCount = windowStartedAt > 0 && now - windowStartedAt < 24 * 60 * 60 * 1000
    ? Number(record?.dailyCount || 0)
    : 0;
  return dailyCount >= EMAIL_CODE_MAX_DAILY_SENDS ? 'RATE_LIMITED' : null;
}

function requiresVerifiedEmailForStateChange(previous, next, userId) {
  const protectedCollections = [
    ['products', item => item.ownerId === userId],
    ['bids', item => item.userId === userId],
    ['auctionRegistrations', item => item.userId === userId],
    ['payments', item => item.buyerId === userId],
    ['walletTopups', item => item.userId === userId],
    ['walletTransactions', item => item.userId === userId],
  ];
  return protectedCollections.some(([collection, isOwned]) => {
    const before = new Map((previous?.[collection] || []).map(item => [item.id, item]));
    return (next?.[collection] || []).some(item => {
      if (!isOwned(item)) return false;
      const old = before.get(item.id);
      return !old || JSON.stringify(old) !== JSON.stringify(item);
    });
  });
}

module.exports = {
  EMAIL_CODE_TTL_MS,
  EMAIL_CODE_RESEND_MS,
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_MAX_DAILY_SENDS,
  normalizeEmail,
  normalizePhone,
  passwordError,
  validateNewPassword,
  validateRegistration,
  createEmailCode,
  hashEmailCode,
  matchesEmailCode,
  getCodeError,
  getResendError,
  requiresVerifiedEmailForStateChange,
};
