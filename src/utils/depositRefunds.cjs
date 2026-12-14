function refundCancelledDeposits({ productId, registrations = [], walletTransactions = [], now = Date.now() }) {
  const knownRefunds = new Set(walletTransactions.map(item => item.refundId || item.id));
  const credits = {};
  const nextTransactions = [...walletTransactions];
  const nextRegistrations = registrations.map(registration => {
    if (registration.productId !== productId || registration.status === 'refunded') return registration;
    const refundId = registration.refundId || `refund:${registration.id || `${productId}:${registration.userId}`}`;
    if (!registration.refundedAt && !knownRefunds.has(refundId)) {
      const amount = Math.max(0, Math.round(Number(registration.depositAmount || 0)));
      if (amount > 0) {
        credits[registration.userId] = (credits[registration.userId] || 0) + amount;
        nextTransactions.unshift({ id: refundId, refundId, userId: registration.userId, type: 'auction_deposit_refund', direction: 'credit', amount, referenceId: productId, createdAt: now });
      }
    }
    return { ...registration, status: 'refunded', refundId, refundedAt: registration.refundedAt || now, settledAt: registration.settledAt || now };
  });
  return { registrations: nextRegistrations, walletTransactions: nextTransactions, credits };
}

module.exports = { refundCancelledDeposits };
