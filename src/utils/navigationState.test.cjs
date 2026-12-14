const test = require('node:test');
const assert = require('node:assert/strict');
const { clearReturnTo, saveReturnTo, consumeReturnTo, RETURN_TO_TTL_MS, canEnterAdmin, isSuspended, shouldResetTabToRoot } = require('./navigationState.cjs');

test('returnTo is preserved once and expires after fifteen minutes', () => {
  const destination = { action: 'joinAuction', productId: 'p1' };
  saveReturnTo(destination, 1000);
  assert.deepEqual(consumeReturnTo(1001), destination);
  assert.equal(consumeReturnTo(1002), null);
  saveReturnTo(destination, 2000);
  assert.equal(consumeReturnTo(2000 + RETURN_TO_TTL_MS), null);
  clearReturnTo();
});

test('route guard permits only active administrators', () => {
  assert.equal(canEnterAdmin({ role: 'admin', status: 'active' }), true);
  assert.equal(canEnterAdmin({ role: 'user', status: 'active' }), false);
  assert.equal(canEnterAdmin({ role: 'admin', status: 'suspended' }), false);
  assert.equal(isSuspended({ status: 'suspended' }), true);
});

test('tab reset is requested only when a focused tab has a nested route', () => {
  assert.equal(shouldResetTabToRoot({ focused: true, stackIndex: 1 }), true);
  assert.equal(shouldResetTabToRoot({ focused: true, stackIndex: 0 }), false);
  assert.equal(shouldResetTabToRoot({ focused: false, stackIndex: 2 }), false);
});
