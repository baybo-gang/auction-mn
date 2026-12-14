const test = require('node:test');
const assert = require('node:assert/strict');
const {
  productValidationError,
  paymentLinkError,
  validateProductUpdate,
  validateStateWrite,
  refundCancelledDeposits,
} = require('./phase1Security.cjs');

const now = 1_900_000_000_000;
const actor = { id: 'buyer-1', role: 'user' };
const user = { id: actor.id, role: 'user', status: 'active', walletBalance: 5000 };
const seller = { id: 'seller-1', role: 'user', status: 'active', walletBalance: 0 };
const product = {
  id: 'product-1', ownerId: seller.id, status: 'approved', currentPrice: 1000,
  startPrice: 1000, bidIncrement: 100, startAt: now - 1000, endAt: now + 10000,
};
const registration = { id: 'reg-1', productId: product.id, userId: actor.id, status: 'active', depositAmount: 200 };

function baseState() {
  return {
    users: [user, seller], products: [product], bids: [], auctionRegistrations: [registration],
    payments: [], walletTopups: [], walletTransactions: [], sellerRatings: [],
  };
}

test('validateStateWrite blocks protected status, winner, price, payment, and wallet fields', () => {
  const previousState = baseState();
  const nextState = structuredClone(previousState);
  nextState.products[0].status = 'sold';
  assert.equal(validateStateWrite({ previousState, nextState, actor, now })?.code, 'STATE_WRITE_FORBIDDEN');
  const sellerNext = structuredClone(previousState);
  for (const [field, value] of [['status', 'sold'], ['winnerId', actor.id], ['currentPrice', 9000]]) {
    const changedProduct = structuredClone(sellerNext);
    changedProduct.products[0][field] = value;
    assert.equal(validateStateWrite({ previousState, nextState: changedProduct, actor: { id: seller.id, role: 'user' }, now })?.code, 'PROTECTED_PRODUCT_FIELD');
  }

  const forgedWallet = structuredClone(previousState);
  forgedWallet.users[0].walletBalance = 999999;
  assert.equal(validateStateWrite({ previousState, nextState: forgedWallet, actor, now })?.code, 'PROTECTED_WALLET_FIELD');

  const paymentState = structuredClone(previousState);
  paymentState.payments = [{ id: 'pay-1', buyerId: actor.id, sellerId: seller.id, productId: product.id, amount: 500, status: 'awaiting' }];
  const paymentNext = structuredClone(paymentState);
  paymentNext.payments[0].status = 'paid';
  assert.equal(validateStateWrite({ previousState: paymentState, nextState: paymentNext, actor, now })?.code, 'PROTECTED_PAYMENT_FIELD');
  const forgedPayment = structuredClone(previousState);
  forgedPayment.payments = [{ id: 'fake', buyerId: actor.id, sellerId: seller.id, productId: product.id, amount: 100, status: 'awaiting' }];
  assert.equal(validateStateWrite({ previousState, nextState: forgedPayment, actor, now })?.code, 'PAYMENT_CREATION_FORBIDDEN');
});

test('validateStateWrite accepts a valid bid and derived current price', () => {
  const previousState = baseState();
  const nextState = structuredClone(previousState);
  nextState.bids = [{ id: 'bid-1', productId: product.id, userId: actor.id, amount: 1100, createdAt: now }];
  nextState.products[0].currentPrice = 1100;
  assert.equal(validateStateWrite({ previousState, nextState, actor, now }), null);
});

test('validateStateWrite allows seller edits to non-protected product fields', () => {
  const previousState = baseState();
  const nextState = structuredClone(previousState);
  nextState.products[0].title = 'Зассан гарчиг';
  assert.equal(validateStateWrite({ previousState, nextState, actor: { id: seller.id, role: 'user' }, now }), null);
});

test('validateStateWrite rejects low, unregistered, self, and forged-owner bids with named error codes', () => {
  const previousState = baseState();
  const low = structuredClone(previousState);
  low.bids = [{ id: 'bid-low', productId: product.id, userId: actor.id, amount: 1099 }];
  assert.equal(validateStateWrite({ previousState, nextState: low, actor, now })?.code, 'BID_TOO_LOW');

  const notJoined = structuredClone(previousState);
  notJoined.auctionRegistrations = [];
  notJoined.bids = [{ id: 'bid-no-reg', productId: product.id, userId: actor.id, amount: 1100 }];
  const noPriorRegistration = { ...previousState, auctionRegistrations: [] };
  assert.equal(validateStateWrite({ previousState: noPriorRegistration, nextState: notJoined, actor, now })?.code, 'NOT_JOINED');

  const selfProduct = { ...product, ownerId: actor.id };
  const selfState = { ...structuredClone(previousState), products: [selfProduct], bids: [{ id: 'bid-self', productId: product.id, userId: actor.id, amount: 1100 }] };
  assert.equal(validateStateWrite({ previousState: { ...previousState, products: [selfProduct] }, nextState: selfState, actor, now })?.code, 'SELF_BID');

  const forged = structuredClone(previousState);
  forged.bids = [{ id: 'bid-forged', productId: product.id, userId: seller.id, amount: 1100 }];
  assert.equal(validateStateWrite({ previousState, nextState: forged, actor, now })?.code, 'BID_OWNER_MISMATCH');
});

test('product endpoint validators enforce owner/admin permissions and body constraints', () => {
  assert.equal(validateProductUpdate(product, { title: 'Өөрчилсөн' }, actor, now)?.code, 'PRODUCT_FORBIDDEN');
  assert.equal(validateProductUpdate(product, { status: 'sold' }, { id: seller.id, role: 'user' }, now)?.code, 'PROTECTED_PRODUCT_FIELD');
  assert.equal(productValidationError({ id: 'x', startPrice: 0, bidIncrement: 100, startAt: now + 1, endAt: now + 2 }, now), 'INVALID_START_PRICE');
  assert.equal(productValidationError({ id: 'x', startPrice: 1, bidIncrement: 0, startAt: now + 1, endAt: now + 2 }, now), 'INVALID_BID_INCREMENT');
  assert.equal(productValidationError({ id: 'x', startPrice: 1, bidIncrement: 1, startAt: now + 1, endAt: now + 1 }, now), 'INVALID_AUCTION_DATES');
  assert.equal(productValidationError({ id: 'x', startPrice: 1, bidIncrement: 1, startAt: now, endAt: now + 1 }, now), 'START_AT_MUST_BE_FUTURE');
  assert.equal(productValidationError({ id: 'x', startPrice: 1, bidIncrement: 1, startAt: now + 1, endAt: now + 2, reservePrice: -1 }, now), 'INVALID_RESERVE_PRICE');
});

test('paymentLinkError prevents forged or mismatched BYL checkout records', () => {
  const linkedProduct = { ...product, paymentId: 'pay-1', winnerId: actor.id, winnerConfirmed: true, currentPrice: 1200 };
  const linkedPayment = { id: 'pay-1', productId: product.id, buyerId: actor.id, sellerId: seller.id, amount: 1000, totalAmount: 1200, depositAppliedAmount: 200 };
  assert.equal(paymentLinkError(linkedPayment, linkedProduct, 1000), null);
  assert.equal(paymentLinkError({ ...linkedPayment, id: 'fake-pay' }, linkedProduct, 1000), 'PAYMENT_NOT_LINKED');
  assert.equal(paymentLinkError(linkedPayment, linkedProduct, 500), 'PAYMENT_NOT_LINKED');
  assert.equal(paymentLinkError({ ...linkedPayment, amount: 1000.5 }, linkedProduct, 1000), 'PAYMENT_NOT_LINKED');
});

test('refundCancelledDeposits returns deposits once and records refundId', () => {
  const initial = { productId: product.id, registrations: [{ ...registration, status: 'forfeited' }], walletTransactions: [], now };
  const first = refundCancelledDeposits(initial);
  assert.equal(first.credits[actor.id], 200);
  assert.equal(first.registrations[0].status, 'refunded');
  assert.equal(first.walletTransactions.length, 1);
  assert.equal(first.walletTransactions[0].refundId, 'refund:reg-1');

  const second = refundCancelledDeposits({ ...initial, registrations: first.registrations, walletTransactions: first.walletTransactions, now: now + 1 });
  assert.deepEqual(second.credits, {});
  assert.equal(second.walletTransactions.length, 1);
});
