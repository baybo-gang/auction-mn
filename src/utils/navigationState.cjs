const RETURN_TO_TTL_MS = 15 * 60 * 1000;
let pendingReturnTo = null;

function saveReturnTo(destination, now = Date.now()) {
  pendingReturnTo = destination && typeof destination === 'object'
    ? { destination, expiresAt: now + RETURN_TO_TTL_MS }
    : null;
  return pendingReturnTo;
}

function consumeReturnTo(now = Date.now()) {
  const saved = pendingReturnTo;
  pendingReturnTo = null;
  return saved && saved.expiresAt > now ? saved.destination : null;
}

function clearReturnTo() {
  pendingReturnTo = null;
}

function canEnterAdmin(user) {
  return user?.role === 'admin' && user?.status !== 'suspended';
}

function isSuspended(user) {
  return user?.status === 'suspended';
}

function shouldResetTabToRoot({ focused, stackIndex = 0 }) {
  return Boolean(focused && stackIndex > 0);
}

module.exports = {
  RETURN_TO_TTL_MS,
  saveReturnTo,
  consumeReturnTo,
  clearReturnTo,
  canEnterAdmin,
  isSuspended,
  shouldResetTabToRoot,
};
