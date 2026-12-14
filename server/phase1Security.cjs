const { isDeepStrictEqual } = require('node:util');
const { validateBid } = require('../src/utils/auctionRules.cjs');
const { refundCancelledDeposits } = require('../src/utils/depositRefunds.cjs');

const PROTECTED_PRODUCT_FIELDS = ['ownerId', 'status', 'winnerId', 'currentPrice'];

function productValidationError(product, now = Date.now()) {
  if (!product || typeof product !== 'object' || !product.id) return 'INVALID_PRODUCT';
  if (!Number.isFinite(Number(product.startPrice)) || Number(product.startPrice) <= 0) return 'INVALID_START_PRICE';
  if (!Number.isFinite(Number(product.bidIncrement)) || Number(product.bidIncrement) <= 0) return 'INVALID_BID_INCREMENT';
  if (!Number.isFinite(Number(product.startAt)) || !Number.isFinite(Number(product.endAt)) || Number(product.endAt) <= Number(product.startAt)) return 'INVALID_AUCTION_DATES';
  if (Number(product.startAt) <= now) return 'START_AT_MUST_BE_FUTURE';
  if (product.reservePrice != null && (!Number.isFinite(Number(product.reservePrice)) || Number(product.reservePrice) < 0)) return 'INVALID_RESERVE_PRICE';
  return null;
}

function pendingProductValidationError(product, now = Date.now()) {
  if (!product || !product.id || product.status !== 'pending') return 'INVALID_PRODUCT_STATUS';
  if (!Number.isFinite(Number(product.startPrice)) || Number(product.startPrice) <= 0) return 'INVALID_START_PRICE';
  if (!Number.isFinite(Number(product.bidIncrement)) || Number(product.bidIncrement) <= 0) return 'INVALID_BID_INCREMENT';
  if (product.reservePrice != null && (!Number.isFinite(Number(product.reservePrice)) || Number(product.reservePrice) < 0)) return 'INVALID_RESERVE_PRICE';
  if (product.scheduledStartAt != null && (!Number.isFinite(Number(product.scheduledStartAt)) || Number(product.scheduledStartAt) <= now)) return 'START_AT_MUST_BE_FUTURE';
  if (product.startAt != null || product.endAt != null || product.winnerId || product.winnerConfirmed || product.paymentId) return 'PROTECTED_PRODUCT_FIELD';
  if (Number(product.currentPrice) !== Number(product.startPrice)) return 'PROTECTED_PRODUCT_FIELD';
  return null;
}

function editableProductValidationError(product) {
  if (!Number.isFinite(Number(product.startPrice)) || Number(product.startPrice) <= 0) return 'INVALID_START_PRICE';
  if (!Number.isFinite(Number(product.bidIncrement)) || Number(product.bidIncrement) <= 0) return 'INVALID_BID_INCREMENT';
  if (product.reservePrice != null && (!Number.isFinite(Number(product.reservePrice)) || Number(product.reservePrice) < 0)) return 'INVALID_RESERVE_PRICE';
  if (product.startAt != null && product.endAt != null && Number(product.endAt) <= Number(product.startAt)) return 'INVALID_AUCTION_DATES';
  return null;
}

function canReadProduct(product, actor) {
  return Boolean(product && actor && (actor.role === 'admin' || product.ownerId === actor.id));
}

function paymentLinkError(payment, product, amount) {
  const storedAmount = Number(payment?.amount);
  const totalAmount = Number(payment?.totalAmount ?? product?.currentPrice);
  const deposit = Number(payment?.depositAppliedAmount || 0);
  if (!payment || !product || product.paymentId !== payment.id || product.winnerId !== payment.buyerId ||
    !product.winnerConfirmed || product.ownerId !== payment.sellerId || !Number.isFinite(totalAmount) ||
    !Number.isSafeInteger(storedAmount) || storedAmount !== amount ||
    !Number.isSafeInteger(totalAmount) || !Number.isSafeInteger(deposit) ||
    amount !== Math.max(0, totalAmount - deposit)) return 'PAYMENT_NOT_LINKED';
  return null;
}

function validateProductUpdate(existing, incoming, actor, now = Date.now()) {
  if (!existing) return { status: 404, code: 'PRODUCT_NOT_FOUND' };
  if (actor.role !== 'admin' && existing.ownerId !== actor.id) return { status: 403, code: 'PRODUCT_FORBIDDEN' };
  if (actor.role !== 'admin') {
    const participants = Number(existing.registrationCount || 0) > 0 || Number(existing.participantCount || 0) > 0 || Boolean(existing.hasParticipants);
    const changedFields = Object.keys(incoming || {}).filter(key => !isDeepStrictEqual(existing[key], incoming[key]));
    if (['ownerId', 'status', 'winnerId', 'currentPrice'].some(key => changedFields.includes(key))) {
      return { status: 403, code: 'PROTECTED_PRODUCT_FIELD' };
    }
    if (participants && changedFields.some(key => !['title', 'description', 'images'].includes(key))) {
      return { status: 403, code: 'PRODUCT_HAS_PARTICIPANTS' };
    }
    const error = editableProductValidationError({ ...existing, ...incoming, id: existing.id });
    return error ? { status: 400, code: error } : null;
  }
  return null;
}

function validateStateWrite({ previousState, nextState, actor, now = Date.now() }) {
  if (!actor?.id || !nextState || typeof nextState !== 'object') return { status: 400, code: 'INVALID_STATE' };
  const previous = previousState || {};
  const incoming = nextState || {};
  const lists = ['users', 'products', 'bids', 'auctionRegistrations', 'payments', 'walletTopups', 'walletTransactions', 'sellerRatings'];
  for (const key of lists) if (incoming[key] != null && !Array.isArray(incoming[key])) return { status: 400, code: 'INVALID_STATE' };

  const productsBefore = new Map((previous.products || []).map(item => [item.id, item]));
  const usersAfter = new Map((incoming.users || []).map(item => [item.id, item]));
  const registrationsBefore = previous.auctionRegistrations || [];
  const bidsBefore = new Map((previous.bids || []).map(item => [item.id, item]));
  const paymentsBefore = new Map((previous.payments || []).map(item => [item.id, item]));
  const topupsBefore = new Map((previous.walletTopups || []).map(item => [item.id, item]));
  const txnsBefore = new Map((previous.walletTransactions || []).map(item => [item.id, item]));

  if (actor.role !== 'admin') {
    const priorActor = (previous.users || []).find(user => user.id === actor.id);
    const incomingActor = (incoming.users || []).find(user => user.id === actor.id);
    if (priorActor && incomingActor && ['role', 'status', 'password', 'walletBalance'].some(field => !isDeepStrictEqual(priorActor[field], incomingActor[field]))) {
      return { status: 403, code: 'PROTECTED_WALLET_FIELD' };
    }

    for (const product of incoming.products || []) {
      const old = productsBefore.get(product.id);
      if (old) {
        if (old.ownerId !== actor.id) {
          const oldWithoutPrice = { ...old };
          const incomingWithoutPrice = { ...product };
          delete oldWithoutPrice.currentPrice;
          delete incomingWithoutPrice.currentPrice;
          if (!isDeepStrictEqual(oldWithoutPrice, incomingWithoutPrice)) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
        } else if (['ownerId', 'status', 'winnerId'].some(field => !isDeepStrictEqual(old[field], product[field]))) {
          return { status: 403, code: 'PROTECTED_PRODUCT_FIELD' };
        }
        if (old.ownerId === actor.id && registrationsBefore.some(item => item.productId === product.id && ['active', 'applied'].includes(item.status)) &&
          ['startPrice', 'bidIncrement', 'startAt', 'endAt', 'reservePrice'].some(field => !isDeepStrictEqual(old[field], product[field]))) {
          return { status: 403, code: 'PRODUCT_HAS_PARTICIPANTS' };
        }
        if (!isDeepStrictEqual(old.currentPrice, product.currentPrice)) {
          const newAmounts = (incoming.bids || []).filter(bid => !bidsBefore.has(bid.id) && bid.productId === product.id).map(bid => Number(bid.amount));
          const derivedPrice = newAmounts.length ? Math.max(...newAmounts) : Number.NaN;
          if (derivedPrice !== Number(product.currentPrice)) return { status: 403, code: old.ownerId === actor.id ? 'PROTECTED_PRODUCT_FIELD' : 'STATE_WRITE_FORBIDDEN' };
        }
        if (old.ownerId === actor.id) {
          const invalidProduct = editableProductValidationError(product);
          if (invalidProduct) return { status: 400, code: invalidProduct };
        }
      } else {
        if (product.ownerId !== actor.id) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
        const invalidProduct = pendingProductValidationError(product, now);
        if (invalidProduct) return { status: 400, code: invalidProduct };
      }
    }

    for (const payment of incoming.payments || []) {
      const old = paymentsBefore.get(payment.id);
      if (old && old.buyerId !== actor.id && old.sellerId !== actor.id && !isDeepStrictEqual(old, payment)) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
      const providerFields = ['checkoutId', 'checkoutUrl', 'checkoutProvider', 'checkoutStatus', 'checkoutExpiresAt'];
      const moneyFields = ['totalAmount', 'depositAppliedAmount', 'dueAt', 'method', 'attempt', 'previousPaymentId', 'paidAt', 'confirmedAt', 'expiredAt', 'paymentSource'];
      if (old && (old.buyerId === actor.id || old.sellerId === actor.id) && (
        !isDeepStrictEqual(old.status, payment.status) || !isDeepStrictEqual(old.amount, payment.amount) ||
        providerFields.some(field => !isDeepStrictEqual(old[field], payment[field])) ||
        moneyFields.some(field => !isDeepStrictEqual(old[field], payment[field]))
      )) return { status: 403, code: 'PROTECTED_PAYMENT_FIELD' };
      if (old && (old.buyerId !== payment.buyerId || old.sellerId !== payment.sellerId || old.productId !== payment.productId)) return { status: 403, code: 'PROTECTED_PAYMENT_FIELD' };
      if (!old) return { status: 403, code: 'PAYMENT_CREATION_FORBIDDEN' };
    }

    for (const topup of incoming.walletTopups || []) {
      const old = topupsBefore.get(topup.id);
      if (old && old.userId !== actor.id && !isDeepStrictEqual(old, topup)) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
      const providerFields = ['checkoutId', 'checkoutUrl', 'checkoutProvider', 'checkoutStatus', 'checkoutExpiresAt'];
      if (old && old.userId === actor.id && (
        !isDeepStrictEqual(old.amount, topup.amount) || !isDeepStrictEqual(old.status, topup.status) ||
        providerFields.some(field => !isDeepStrictEqual(old[field], topup[field]))
      )) return { status: 403, code: 'PROTECTED_WALLET_FIELD' };
      if (old && old.userId !== topup.userId) return { status: 403, code: 'PROTECTED_WALLET_FIELD' };
      if (!old && topup.userId !== actor.id) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
      if (!old && (!Number.isSafeInteger(Number(topup.amount)) || Number(topup.amount) <= 0 || !['pending', 'awaiting'].includes(topup.status))) return { status: 400, code: 'INVALID_PAYMENT_AMOUNT' };
    }

    for (const txn of incoming.walletTransactions || []) {
      const old = txnsBefore.get(txn.id);
      if (old && !isDeepStrictEqual(old, txn)) return { status: 403, code: 'IMMUTABLE_WALLET_TRANSACTION' };
      if (!old) return { status: 403, code: txn.userId === actor.id ? 'WALLET_TRANSACTION_CREATION_FORBIDDEN' : 'STATE_WRITE_FORBIDDEN' };
    }

    const simulatedPrices = new Map((previous.products || []).map(item => [item.id, Number(item.currentPrice || 0)]));
    const orderedBids = [...(incoming.bids || [])].sort((left, right) => Number(left.createdAt || 0) - Number(right.createdAt || 0));
    for (const bid of orderedBids) {
      const old = bidsBefore.get(bid.id);
      if (old && !isDeepStrictEqual(old, bid)) return { status: 403, code: 'IMMUTABLE_BID' };
      if (!old) {
        const originalProduct = productsBefore.get(bid.productId);
        const product = originalProduct ? { ...originalProduct, currentPrice: simulatedPrices.get(bid.productId) } : null;
        const user = usersAfter.get(actor.id);
        const registration = registrationsBefore.find(item => item.productId === bid.productId && item.userId === actor.id && ['active', 'ACTIVE'].includes(item.status));
        const error = validateBid({ product, bidder: user, registration, amount: bid.amount, now });
        if (error) return { status: 400, code: error };
        if (bid.userId !== actor.id) return { status: 403, code: 'BID_OWNER_MISMATCH' };
        simulatedPrices.set(bid.productId, Number(bid.amount));
      } else if (bid.userId !== actor.id && !isDeepStrictEqual(old, bid)) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
    }

    const ratingKeys = new Set();
    for (const rating of incoming.sellerRatings || []) {
      const key = `${rating.productId}:${rating.raterId}`;
      if (ratingKeys.has(key)) return { status: 409, code: 'DUPLICATE_SELLER_RATING' };
      ratingKeys.add(key);
      const old = (previous.sellerRatings || []).find(item => item.id === rating.id);
      if (old && !isDeepStrictEqual(old, rating)) return { status: 403, code: 'IMMUTABLE_SELLER_RATING' };
      if (!old && rating.raterId !== actor.id) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
      const duplicate = (previous.sellerRatings || []).find(item => item.productId === rating.productId && item.raterId === rating.raterId && item.id !== rating.id);
      if (duplicate) return { status: 409, code: 'DUPLICATE_SELLER_RATING' };
    }

    for (const registration of incoming.auctionRegistrations || []) {
      const old = (previous.auctionRegistrations || []).find(item => item.id === registration.id);
      if (old && old.userId !== actor.id && !isDeepStrictEqual(old, registration)) return { status: 403, code: 'STATE_WRITE_FORBIDDEN' };
      if (old && !isDeepStrictEqual(old, registration)) return { status: 403, code: 'IMMUTABLE_REGISTRATION' };
      if (!old) return { status: 403, code: registration.userId === actor.id ? 'REGISTRATION_CREATION_FORBIDDEN' : 'STATE_WRITE_FORBIDDEN' };
    }
  }
  return null;
}

module.exports = { productValidationError, pendingProductValidationError, editableProductValidationError, canReadProduct, paymentLinkError, validateProductUpdate, validateStateWrite, refundCancelledDeposits };
