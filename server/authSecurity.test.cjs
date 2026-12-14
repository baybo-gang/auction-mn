const test = require('node:test');
const assert = require('node:assert/strict');
const {
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_RESEND_MS,
  EMAIL_CODE_TTL_MS,
  createEmailCode,
  getCodeError,
  getResendError,
  normalizeEmail,
  normalizePhone,
  requiresVerifiedEmailForStateChange,
  validateRegistration,
} = require('./authSecurity.cjs');

const secret = 'test-hmac-secret';

test('registration validator normalizes Mongolian email and phone and checks name bounds', () => {
  assert.deepEqual(validateRegistration({
    name: '  Bayar  ',
    email: ' BAYAR@example.com ',
    phone: '99112233',
    password: 'pass1234',
  }), { name: 'Bayar', email: 'bayar@example.com', phone: '+97699112233' });
  assert.equal(validateRegistration({ name: 'A', email: 'a@b.mn', phone: '99112233', password: 'pass1234' }).error, 'INVALID_NAME');
  assert.equal(validateRegistration({ name: 'Bayar', email: 'bad', phone: '99112233', password: 'pass1234' }).error, 'INVALID_EMAIL');
  assert.equal(validateRegistration({ name: 'Bayar', email: 'a@b.mn', phone: '9911223', password: 'pass1234' }).error, 'INVALID_PHONE');
  assert.equal(validateRegistration({ name: 'Bayar', email: 'a@b.mn', phone: '99112233', password: 'password' }).error, 'WEAK_PASSWORD');
});

test('email normalization and OTP code hashes are stable without exposing plaintext', () => {
  assert.equal(normalizeEmail(' USER@Example.COM '), 'user@example.com');
  assert.equal(normalizePhone('+976 9911 2233'), '+97699112233');
  const record = createEmailCode(1000, secret);
  assert.match(record.code, /^\d{6}$/);
  assert.notEqual(record.codeHash, record.code);
  assert.equal(getCodeError({ code: record.code, record, now: 1001, secret }), null);
});

test('OTP rejects incorrect, expired, and exhausted codes', () => {
  const record = createEmailCode(1000, secret);
  const incorrectCode = record.code === '000000' ? '000001' : '000000';
  assert.equal(getCodeError({ code: incorrectCode, record, now: 1001, secret }), 'OTP_INVALID');
  assert.equal(getCodeError({ code: record.code, record, now: 1000 + EMAIL_CODE_TTL_MS, secret }), 'OTP_EXPIRED');
  assert.equal(getCodeError({ code: record.code, record: { ...record, attempts: EMAIL_CODE_MAX_ATTEMPTS }, now: 1001, secret }), 'OTP_ATTEMPTS_EXCEEDED');
});

test('OTP resend waits sixty seconds and caps daily sends', () => {
  const record = { sentAt: 1000, dayStartedAt: 1000, dailyCount: 1 };
  assert.equal(getResendError({ record, now: 1000 + EMAIL_CODE_RESEND_MS - 1 }), 'OTP_RESEND_TOO_SOON');
  assert.equal(getResendError({ record, now: 1000 + EMAIL_CODE_RESEND_MS }), null);
  assert.equal(getResendError({ record: { ...record, dailyCount: 10 }, now: 1000 + EMAIL_CODE_RESEND_MS }), 'RATE_LIMITED');
});

test('unverified state changes are limited to non-auction profile data', () => {
  const previous = { products: [], bids: [], auctionRegistrations: [], payments: [], walletTopups: [], walletTransactions: [] };
  assert.equal(requiresVerifiedEmailForStateChange(previous, { ...previous, products: [{ id: 'p1', ownerId: 'u1' }] }, 'u1'), true);
  assert.equal(requiresVerifiedEmailForStateChange(previous, { ...previous, bids: [{ id: 'b1', userId: 'u1' }] }, 'u1'), true);
  assert.equal(requiresVerifiedEmailForStateChange(previous, { ...previous, bids: [{ id: 'b1', userId: 'u2' }] }, 'u1'), false);
  assert.equal(requiresVerifiedEmailForStateChange(previous, { ...previous }, 'u1'), false);
});
