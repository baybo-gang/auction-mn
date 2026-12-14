const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBid, getLifecycleTransition, isAlreadyJoined } = require('./auctionRules.cjs');

const now = 1_000_000;
const product = {
  id: 'lot-1',
  ownerId: 'seller-1',
  status: 'approved',
  currentPrice: 20_000,
  bidIncrement: 1_000,
  endAt: now + 60_000,
};
const bidder = { id: 'buyer-1', role: 'user', status: 'active' };
const registration = { status: 'active' };

test('accepts a bid at the current minimum', () => {
  assert.equal(validateBid({ product, bidder, registration, amount: 21_000, now }), null);
});

test('rejects bids below the bid step with a stable error code', () => {
  assert.equal(validateBid({ product, bidder, registration, amount: 20_999, now }), 'BID_TOO_LOW');
});

test('requires an active auction registration and open auction', () => {
  assert.equal(validateBid({ product, bidder, registration: null, amount: 21_000, now }), 'NOT_JOINED');
  assert.equal(validateBid({ product: { ...product, endAt: now }, bidder, registration, amount: 21_000, now }), 'AUCTION_ENDED');
});

test('joining is idempotent for an active registration', () => {
  assert.equal(isAlreadyJoined(registration), true);
  assert.equal(isAlreadyJoined({ status: 'refunded' }), false);
});

test('auction lifecycle only moves through upcoming, live, ended, settled', () => {
  assert.equal(getLifecycleTransition({ status: 'scheduled', startAt: now, now }), 'LIVE');
  assert.equal(getLifecycleTransition({ status: 'approved', endAt: now, now }), 'ENDED');
  assert.equal(getLifecycleTransition({ status: 'ended', winnerConfirmed: true, paymentStatus: 'awaiting', now }), null);
  assert.equal(getLifecycleTransition({ status: 'ended', winnerConfirmed: true, paymentStatus: 'confirmed', now }), 'SETTLED');
});
