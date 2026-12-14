function validateBid({ product, bidder, registration, amount, now = Date.now() }) {
  if (!product || !['approved', 'LIVE'].includes(product.status)) return 'AUCTION_ENDED';
  if (product.ownerId === bidder?.id) return 'SELF_BID';
  if (!bidder || bidder.role !== 'user' || (bidder.status && bidder.status !== 'active')) return 'ACCOUNT_INACTIVE';
  if (!registration || !['active', 'ACTIVE'].includes(registration.status)) return 'NOT_JOINED';
  if (!product.endAt || Number(product.endAt) <= now) return 'AUCTION_ENDED';
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) return 'INVALID_AMOUNT';

  const minimum = Number(product.currentPrice || 0) + Number(product.bidIncrement || 1000);
  return Number(amount) < minimum ? 'BID_TOO_LOW' : null;
}

function getLifecycleTransition({ status, startAt, endAt, winnerConfirmed, paymentStatus, now = Date.now() }) {
  if (['scheduled', 'UPCOMING'].includes(status) && Number(startAt) > 0 && Number(startAt) <= now) return 'LIVE';
  if (['approved', 'LIVE'].includes(status) && Number(endAt) > 0 && Number(endAt) <= now) return 'ENDED';
  if (['ended', 'ENDED'].includes(status) && winnerConfirmed && ['confirmed', 'success'].includes(paymentStatus)) return 'SETTLED';
  return null;
}

function isAlreadyJoined(registration) {
  return ['active', 'ACTIVE'].includes(registration?.status);
}

module.exports = { validateBid, getLifecycleTransition, isAlreadyJoined };
