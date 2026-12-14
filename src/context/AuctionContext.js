import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { createSeedState } from '../data/seed';
import { authLogin, authRegister, cancelProduct, initDatabase, isSeeded, joinAuction, loadState, payPaymentWithWallet, requestPasswordReset, resendEmailCode, resetPassword as resetPasswordRequest, restoreAuthSession, saveState, seedDatabase, setAuthTokens, subscribeAuthExpired, verifyEmailCode, verifyPasswordResetCode } from '../database/db';
import {
  isSpecialListingCategory,
} from '../utils/specialListings';
import { useUi } from './UiContext';
const { validateBid, getLifecycleTransition, isAlreadyJoined } = require('../utils/auctionRules.cjs');
const { refundCancelledDeposits } = require('../utils/depositRefunds.cjs');

const AuctionContext = createContext(null);

const createId = prefix => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
const PAYMENT_DUE_DAYS = 3;
const PAYMENT_DUE_MS = PAYMENT_DUE_DAYS * 24 * 60 * 60 * 1000;

const normalizeWalletCopy = value => {
  if (typeof value !== 'string') {
    return value;
  }

  return value
    .replace(/Wallet цэнэглэлт амжилттай/g, 'Төлбөр амжилттай')
    .replace(/Wallet төлбөр хийгдлээ/g, 'Төлбөр хийгдлээ')
    .replace(/Wallet цэнэглэлт/g, 'Орлого')
    .replace(/wallet-д/g, 'үлдэгдэлд')
    .replace(/wallet-аар/g, 'үлдэгдлээр')
    .replace(/wallet-аас/g, 'үлдэгдлээс')
    .replace(/wallet-аа/g, 'үлдэгдлээ')
    .replace(/Wallet/g, 'Төлбөр')
    .replace(/wallet/g, 'төлбөр');
};

const createNotification = (userId, title, message, type = 'system') => ({
  id: createId('note'),
  userId,
  title: normalizeWalletCopy(title),
  message: normalizeWalletCopy(message),
  type,
  createdAt: Date.now(),
  read: false,
});

const createAudit = (actor, action, targetType, targetId, description) => ({
  id: createId('audit'),
  actorId: actor?.id || 'system',
  actorRole: actor?.role || 'system',
  action,
  targetType,
  targetId,
  description: normalizeWalletCopy(description),
  createdAt: Date.now(),
});

const normalizeProductImages = payload => {
  const imageList = Array.isArray(payload?.images) ? payload.images.filter(Boolean) : [];

  if (imageList.length > 0) {
    return imageList.slice(0, 5);
  }

  if (payload?.imageUrl) {
    return [payload.imageUrl];
  }

  return [];
};

const normalizePaymentProfile = payload => ({
  provider: payload?.provider?.trim() || '',
  merchantCode: payload?.merchantCode?.trim() || '',
  merchantName: payload?.merchantName?.trim() || '',
  phone: payload?.phone?.trim() || '',
  instructions: payload?.instructions?.trim() || '',
});

const normalizeProductTitle = (categoryId, title) => {
  const trimmedTitle = title?.trim() || '';
  return categoryId === 'numbers'
    ? trimmedTitle.replace(/\b(\d{4})[-\s]?(\d{4})\b/g, '$1 $2')
    : trimmedTitle;
};

const withoutPersistedSession = state => ({
  ...state,
  session: { currentUserId: null },
});

const getRankedBidCandidates = (bids, productId, excludedUserIds = []) => {
  const excludedUsers = new Set(excludedUserIds.filter(Boolean));
  const seenUsers = new Set();

  return bids
    .filter(bid => bid.productId === productId && !excludedUsers.has(bid.userId))
    .sort((left, right) => right.amount - left.amount || right.createdAt - left.createdAt)
    .filter(bid => {
      if (seenUsers.has(bid.userId)) {
        return false;
      }

      seenUsers.add(bid.userId);
      return true;
    });
};

const getHighestBid = (bids, productId, excludedUserIds = []) =>
  getRankedBidCandidates(bids, productId, excludedUserIds)[0] || null;

const getPaymentDueAt = payment => {
  if (!payment) {
    return null;
  }

  const dueAt = Number(payment.dueAt || 0);
  if (dueAt > 0) {
    return dueAt;
  }

  const createdAt = Number(payment.createdAt || 0);
  return createdAt > 0 ? createdAt + PAYMENT_DUE_MS : null;
};

const isPaymentPastDue = (payment, now = Date.now()) => {
  const dueAt = getPaymentDueAt(payment);
  return payment?.status === 'awaiting' && Boolean(dueAt) && dueAt <= now;
};

const createPayment = ({ product, buyerId, amount, now, method = 'auction', previousPaymentId = null, attempt = 1 }) => ({
  id: createId('payment'),
  productId: product.id,
  buyerId,
  sellerId: product.ownerId,
  amount: Number(amount || 0),
  status: 'awaiting',
  method,
  createdAt: now,
  dueAt: now + PAYMENT_DUE_MS,
  paidAt: null,
  confirmedAt: null,
  expiredAt: null,
  previousPaymentId,
  attempt,
});

const uniq = values => Array.from(new Set(values.filter(Boolean)));

const DEPOSIT_RATE_NORMAL = 0.10;
const DEPOSIT_RATE_WARNING = 0.15;
const UNPAID_RESTRICT_THRESHOLD = 3;
const UNPAID_WARNING_THRESHOLD = 1;
const BID_RISK_LEVELS = {
  low: 'low',
  medium: 'medium',
  high: 'high',
};
const RAPID_BID_WINDOW_MS = 5 * 60 * 1000;

const getDepositRate = user => {
  const unpaid = Number(user?.totalUnpaid || 0);
  return unpaid >= UNPAID_WARNING_THRESHOLD ? DEPOSIT_RATE_WARNING : DEPOSIT_RATE_NORMAL;
};

const calcDeposit = (amount, user) =>
  Math.ceil(Number(amount) * getDepositRate(user));

const getAuctionRegistration = (state, productId, userId) =>
  (state.auctionRegistrations || []).find(
    item => item.productId === productId && item.userId === userId
  ) || null;

const getActiveAuctionRegistration = (state, productId, userId) => {
  const registration = getAuctionRegistration(state, productId, userId);
  return registration && ['active', 'applied'].includes(registration.status) ? registration : null;
};

const normalizeComparableText = value =>
  `${value || ''}`.trim().toLowerCase().replace(/\s+/g, '');

const createBidRiskAssessment = ({ state, product, actor, amount, now }) => {
  const seller = state.users.find(user => user.id === product.ownerId);
  const productBids = (state.bids || []).filter(bid => bid.productId === product.id);
  const recentUserBids = productBids.filter(
    bid => bid.userId === actor.id && now - Number(bid.createdAt || 0) <= RAPID_BID_WINDOW_MS
  );
  const recentAllBids = (state.bids || []).filter(
    bid => bid.userId === actor.id && now - Number(bid.createdAt || 0) <= RAPID_BID_WINDOW_MS
  );
  const increment = Number(product.bidIncrement || 1000);
  const currentPrice = Number(product.currentPrice || 0);
  const jumpAmount = Number(amount || 0) - currentPrice;
  const flags = [];
  let score = 0;

  if (recentUserBids.length >= 2) {
    flags.push('rapid_repeat_bid');
    score += 35;
  }

  if (recentAllBids.length >= 5) {
    flags.push('cross_auction_burst');
    score += 20;
  }

  if (increment > 0 && jumpAmount >= increment * 8) {
    flags.push('large_price_jump');
    score += 20;
  }

  if (currentPrice > 0 && Number(amount || 0) >= currentPrice * 1.8) {
    flags.push('price_spike');
    score += 15;
  }

  if (Number(actor.totalUnpaid || 0) > 0) {
    flags.push('unpaid_history');
    score += Math.min(25, Number(actor.totalUnpaid || 0) * 12);
  }

  if (seller) {
    const samePhone = normalizeComparableText(actor.phone) && normalizeComparableText(actor.phone) === normalizeComparableText(seller.phone);
    const sameAddress = normalizeComparableText(actor.address) && normalizeComparableText(actor.address) === normalizeComparableText(seller.address);

    if (samePhone || sameAddress) {
      flags.push('possible_connected_account');
      score += samePhone ? 40 : 25;
    }
  }

  const ageMs = now - Number(actor.createdAt || now);
  if (ageMs >= 0 && ageMs < 24 * 60 * 60 * 1000) {
    flags.push('new_account');
    score += 15;
  }

  const cappedScore = Math.min(100, score);
  const level = cappedScore >= 70
    ? BID_RISK_LEVELS.high
    : cappedScore >= 35
      ? BID_RISK_LEVELS.medium
      : BID_RISK_LEVELS.low;

  return {
    score: cappedScore,
    level,
    flags,
    reviewed: level === BID_RISK_LEVELS.low,
  };
};

const getWalletLockedAmount = (state, userId, excludeProductId = null) => {
  if (!userId) return 0;

  // Lock: payment awaiting for won auctions
  const paymentLock = state.products.reduce((sum, product) => {
    if (product.id === excludeProductId || product.ownerId === userId) return sum;
    const payment = state.payments.find(item => item.id === product.paymentId && item.buyerId === userId);
    const shouldLock = Boolean(product.winnerConfirmed && payment?.status === 'awaiting' && !isPaymentPastDue(payment));
    return shouldLock ? sum + Number(payment.amount || 0) : sum;
  }, 0);

  return paymentLock;
};

const getWalletAvailableAmount = (state, userId, excludeProductId = null) => {
  const user = state.users.find(item => item.id === userId);
  const balance = Number(user?.walletBalance || 0);
  const locked = getWalletLockedAmount(state, userId, excludeProductId);

  return Math.max(0, balance - locked);
};

const applyAuctionLifecycle = state => {
  const now = Date.now();
  let changed = false;
  const nextNotifications = [...(state.notifications || [])];
  const nextAudits = [...(state.audits || [])];
  let nextPayments = [...(state.payments || [])];
  let nextUsers = [...(state.users || [])];
  let nextWalletTransactions = [...(state.walletTransactions || [])];
  let nextAuctionRegistrations = [...(state.auctionRegistrations || [])];

  const settleRegistration = (registration, status, type, direction = null) => {
    if (!registration || registration.status !== 'active') {
      return 0;
    }

    const amount = Number(registration.depositAmount || 0);
    nextAuctionRegistrations = nextAuctionRegistrations.map(item =>
      item.id === registration.id
        ? {
            ...item,
            status,
            settledAt: now,
          }
        : item
    );

    if (direction === 'credit' && amount > 0) {
      nextUsers = nextUsers.map(user =>
        user.id === registration.userId
          ? { ...user, walletBalance: Number(user.walletBalance || 0) + amount }
          : user
      );
    }

    if (type && amount > 0) {
      nextWalletTransactions = [
        {
          id: createId('wallet-tx'),
          userId: registration.userId,
          type,
          direction: direction || 'debit',
          amount,
          referenceId: registration.productId,
          createdAt: now,
        },
        ...nextWalletTransactions,
      ];
    }

    return amount;
  };

  const refundAuctionRegistrations = (productId, excludedUserIds = []) => {
    const excluded = new Set(excludedUserIds.filter(Boolean));
    nextAuctionRegistrations
      .filter(item => item.productId === productId && item.status === 'active' && !excluded.has(item.userId))
      .forEach(registration => {
        settleRegistration(registration, 'refunded', 'auction_deposit_refund', 'credit');
      });
  };

  const expirePayment = payment => {
    nextPayments = nextPayments.map(item =>
      item.id === payment.id
        ? {
            ...item,
            status: 'expired',
            dueAt: getPaymentDueAt(item),
            expiredAt: item.expiredAt || now,
            checkoutStatus: item.checkoutStatus === 'complete' ? item.checkoutStatus : 'expired',
          }
        : item
    );
  };

  const penalizeDefaulter = (buyerId, productId) => {
    const registration = nextAuctionRegistrations.find(
      item => item.productId === productId && item.userId === buyerId && ['active', 'applied'].includes(item.status)
    );
    const forfeitAmount = Number(registration?.depositAmount || 0);

    if (registration) {
      nextAuctionRegistrations = nextAuctionRegistrations.map(item =>
        item.id === registration.id
          ? {
              ...item,
              status: 'forfeited',
              settledAt: now,
            }
          : item
      );
    }

    nextUsers = nextUsers.map(user => {
      if (user.id !== buyerId) return user;
      const newUnpaid = Number(user.totalUnpaid || 0) + 1;
      const shouldRestrict = newUnpaid >= UNPAID_RESTRICT_THRESHOLD && user.status === 'active';
      return {
        ...user,
        totalUnpaid: newUnpaid,
        ...(shouldRestrict ? { status: 'restricted' } : {}),
      };
    });

    if (forfeitAmount > 0) {
      nextWalletTransactions = [
        {
          id: createId('wallet-tx'),
          userId: buyerId,
          type: 'deposit_forfeit',
          direction: 'debit',
          amount: forfeitAmount,
          referenceId: productId,
          createdAt: now,
        },
        ...nextWalletTransactions,
      ];
    }

    const updatedUser = nextUsers.find(u => u.id === buyerId);
    if (updatedUser?.status === 'restricted') {
      nextNotifications.push(
        createNotification(
          buyerId,
          'Эрх хязгаарлагдлаа',
          `Та ${updatedUser.totalUnpaid} удаа төлбөр хийгээгүй тул дуудлагад оролцох эрх хязгаарлагдлаа.`,
          'user'
        )
      );
    }
  };

  const addWinnerHistory = (product, payment) => [
    ...(product.winnerHistory || []),
    {
      userId: payment.buyerId,
      paymentId: payment.id,
      amount: Number(payment.amount || 0),
      expiredAt: now,
      reason: 'payment_timeout',
    },
  ];

  const nextProducts = state.products.map(product => {
    if (getLifecycleTransition({ status: product.status, startAt: product.startAt, endAt: product.endAt, now }) === 'LIVE') {
      changed = true;
      const interestedUserIds = state.users
        .filter(user => user.role === 'user' && (user.savedProductIds || []).includes(product.id))
        .map(user => user.id);

      nextNotifications.push(
        createNotification(
          product.ownerId,
          'Дуудлага худалдаа эхэллээ',
          `"${product.title}" бараа одоо үнэ санал авч эхэллээ.`,
          'auction'
        ),
        ...interestedUserIds.map(userId =>
          createNotification(
            userId,
            'Хадгалсан дуудлага худалдаа эхэллээ',
            `"${product.title}" бараанд одоо үнэ санал өгөх боломжтой.`,
            'auction'
          )
        )
      );

      return {
        ...product,
        status: 'approved',
        endAt: product.endAt || product.startAt + Number(product.durationHours || 24) * 60 * 60 * 1000,
      };
    }

    if (getLifecycleTransition({ status: product.status, startAt: product.startAt, endAt: product.endAt, now }) === 'ENDED') {
      changed = true;
      const highestBid = getHighestBid(state.bids, product.id);
      const reserveNotMet = Boolean(
        highestBid && Number(product.reservePrice || 0) > 0 &&
        Number(highestBid.amount || 0) < Number(product.reservePrice)
      );

      if (!highestBid || reserveNotMet) {
        refundAuctionRegistrations(product.id);
        nextNotifications.push(
          createNotification(
            product.ownerId,
            reserveNotMet ? 'Нөөц үнэ хүрээгүй' : 'Дуудлага худалдаа саналгүй дууслаа',
            reserveNotMet
              ? `“${product.title}” барааны хамгийн өндөр санал нөөц үнэд хүрээгүй тул борлуулалт хийгдсэнгүй.`
              : `“${product.title}” бараанд хүчинтэй санал ирээгүй байна.`,
            'auction'
          ),
          ...(reserveNotMet
            ? [createNotification(
                highestBid.userId,
                'Нөөц үнэ хүрээгүй',
                `“${product.title}” барааны нөөц үнэд санал хүрээгүй тул та ялагч болоогүй. Барьцаа буцаагдлаа.`,
                'auction'
              )]
            : [])
        );

        return {
          ...product,
          status: 'expired',
          winnerId: null,
          winnerConfirmed: false,
          paymentId: null,
          paymentDueAt: null,
          settledAt: now,
        };
      }

      nextNotifications.push(
        createNotification(
          highestBid.userId,
          'Та хамгийн өндөр саналтай үлдлээ',
          `“${product.title}” дуудлага худалдаанд та хамгийн өндөр саналтай үлдлээ. Админ баталгаажуулсны дараа төлбөрийн хугацаа эхэлнэ.`,
          'auction'
        ),
        createNotification(
          product.ownerId,
          'Дуудлага худалдаа дууслаа',
          `“${product.title}” барааны ялагчийн кандидат тодорлоо. Админ баталгаажуулсны дараа төлбөрийн хугацаа эхэлнэ.`,
          'auction'
        )
      );
      nextAudits.unshift(
        createAudit(
          null,
          'winner_candidate_selected',
          'product',
          product.id,
          'Дуудлага дуусаж хамгийн өндөр саналтай ялагчийн кандидат тодорсон.'
        )
      );

      return {
        ...product,
        status: 'ended',
        currentPrice: highestBid.amount,
        winnerId: highestBid.userId,
        winnerConfirmed: false,
        paymentId: null,
        paymentDueAt: null,
        winnerAttempt: 1,
        paymentDefaultedUserIds: [],
        winnerHistory: [],
        settledAt: now,
      };
    }

    if (product.status !== 'ended' || !product.winnerConfirmed || !product.paymentId) {
      return product;
    }

    const activePayment = nextPayments.find(payment => payment.id === product.paymentId);

    if (
      !activePayment ||
      activePayment.status !== 'awaiting' ||
      activePayment.checkoutStatus === 'complete' ||
      !isPaymentPastDue(activePayment, now)
    ) {
      return product;
    }

    changed = true;
    expirePayment(activePayment);
    penalizeDefaulter(activePayment.buyerId, product.id);
    nextAudits.unshift(
      createAudit(
        null,
        'payment_expired',
        'payment',
        activePayment.id,
        'Төлбөрийн хугацаа дуусаж ялагчийн эрхийг цуцалсан.'
      )
    );

    const defaultedUserIds = uniq([
      ...(product.paymentDefaultedUserIds || []),
      ...nextPayments
        .filter(payment => payment.productId === product.id && payment.status === 'expired')
        .map(payment => payment.buyerId),
      activePayment.buyerId,
      product.winnerId,
    ]);
    const nextBid = getHighestBid(state.bids, product.id, defaultedUserIds);
    const winnerHistory = addWinnerHistory(product, activePayment);

    nextNotifications.push(
      createNotification(
        activePayment.buyerId,
        'Төлбөрийн хугацаа дууслаа',
        `“${product.title}” барааны төлбөр 3 хоногийн дотор хийгдээгүй тул таны худалдан авах эрх дууслаа.`,
        'payment'
      )
    );

    if (!nextBid) {
      refundAuctionRegistrations(product.id, defaultedUserIds);
      nextNotifications.push(
        createNotification(
          product.ownerId,
          'Борлуулалт цуцлагдлаа',
          `“${product.title}” бараанд төлбөр хийх дараагийн санал өгсөн хэрэглэгч үлдээгүй байна.`,
          'auction'
        )
      );

      return {
        ...product,
        status: 'payment_expired',
        winnerId: null,
        winnerConfirmed: false,
        paymentDueAt: null,
        paymentDefaultedUserIds: defaultedUserIds,
        winnerHistory,
        settledAt: now,
      };
    }

    const nextAttempt = Number(product.winnerAttempt || 1) + 1;
    nextNotifications.push(
      createNotification(
        nextBid.userId,
        'Танд худалдан авах эрх шилжлээ',
        `Өмнөх ялагч төлбөрөө төлөөгүй тул “${product.title}” бараа танд санал болгогдлоо. Админ баталгаажуулсны дараа төлбөрийн хугацаа эхэлнэ.`,
        'payment'
      ),
      createNotification(
        product.ownerId,
        'Ялагч дараагийн санал руу шилжлээ',
        `“${product.title}” барааны өмнөх ялагч төлөөгүй тул дараагийн өндөр саналтай хэрэглэгчид шилжүүллээ.`,
        'auction'
      )
    );

    return {
      ...product,
      currentPrice: nextBid.amount,
      winnerId: nextBid.userId,
      winnerConfirmed: false,
      paymentId: null,
      paymentDueAt: null,
      winnerAttempt: nextAttempt,
      paymentDefaultedUserIds: defaultedUserIds,
      winnerHistory,
    };
  });

  if (!changed) {
    return state;
  }

  return {
    ...state,
    products: nextProducts,
    payments: nextPayments,
    notifications: nextNotifications,
    audits: nextAudits,
    users: nextUsers,
    walletTransactions: nextWalletTransactions,
    auctionRegistrations: nextAuctionRegistrations,
  };
};

function reducer(baseState, action) {
  const state = action.type === 'SYNC_LIFECYCLE' ? baseState : applyAuctionLifecycle(baseState);
  const now = Date.now();

  switch (action.type) {
    case 'HYDRATE':
      return action.payload;

    case 'SYNC_LIFECYCLE':
      return applyAuctionLifecycle(baseState);

    case 'LOGIN': {
      const alreadyInState = state.users.some(u => u.id === action.userId);
      return {
        ...state,
        users: alreadyInState ? state.users : [action.user, ...state.users],
        session: { currentUserId: action.userId },
      };
    }

    case 'LOGOUT':
      return {
        ...state,
        session: { currentUserId: null },
      };

    case 'REGISTER':
      return {
        ...state,
        session: { currentUserId: action.user.id },
        users: [{ totalWins: 0, totalPaid: 0, totalUnpaid: 0, ...action.user }, ...state.users],
        audits: [createAudit(action.user, 'user_registered', 'user', action.user.id, 'Шинэ хэрэглэгч бүртгүүлсэн.'), ...state.audits],
      };

    case 'UPDATE_PROFILE':
      return {
        ...state,
        users: state.users.map(user =>
          user.id === action.userId
            ? {
                ...user,
                ...action.payload,
              }
            : user
        ),
        audits: [createAudit(action.actor, 'profile_updated', 'user', action.userId, 'Профайл шинэчилсэн.'), ...state.audits],
      };

    case 'CREATE_PRODUCT': {
      const productImages = normalizeProductImages(action.payload);
      const product = {
        id: createId('product'),
        ownerId: action.actor.id,
        title: action.payload.title,
        description: action.payload.description,
        category: action.payload.category,
        condition: action.payload.condition,
        images: productImages,
        imageUrl: productImages[0] || action.payload.imageUrl,
        startPrice: action.payload.startPrice,
        currentPrice: action.payload.startPrice,
        reservePrice: action.payload.reservePrice || null,
        buyNowPrice: action.payload.buyNowPrice || null,
        bidIncrement: action.payload.bidIncrement || 1000,
        auctionType: action.payload.auctionType || 'english',
        shippingType: action.payload.shippingType || 'pickup',
        shippingCost: action.payload.shippingCost || 0,
        shippingNote: action.payload.shippingNote || '',
        location: action.payload.location || '',
        tags: action.payload.tags || [],
        specialIntent: action.payload.specialIntent || null,
        viewCount: 0,
        isFeatured: Boolean(action.payload.isFeatured),
        durationHours: action.payload.durationHours,
        scheduledStartAt: action.payload.scheduledStartAt || null,
        createdAt: now,
        startAt: null,
        endAt: null,
        status: 'pending',
        winnerId: null,
        winnerConfirmed: false,
        paymentId: null,
        paymentDueAt: null,
        winnerAttempt: 0,
        paymentDefaultedUserIds: [],
        winnerHistory: [],
        settledAt: null,
      };
      const adminNotifications = state.users
        .filter(user => user.role === 'admin')
        .map(user =>
          createNotification(
            user.id,
            'Шинэ бараа баталгаажуулалт хүлээж байна',
            `”${product.title}” барааг шалгана уу.`,
            'review'
          )
        );

      const ownerNotification = createNotification(
        action.actor.id,
        'Бараа амжилттай бүртгэгдлээ',
        `”${product.title}” бараа хянагдаж байна. Батлагдсаны дараа ${product.durationHours} цагийн дуудлага эхэлнэ.`,
        'review'
      );

      return {
        ...state,
        products: [product, ...state.products],
        notifications: [...state.notifications, ownerNotification, ...adminNotifications],
        audits: [createAudit(action.actor, 'product_created', 'product', product.id, 'Шинэ бараа бүртгэсэн.'), ...state.audits],
      };
    }

    case 'UPDATE_PRODUCT':
      return {
        ...state,
        products: state.products.map(product =>
          product.id === action.productId
            ? {
                ...product,
                ...action.payload,
                currentPrice: action.payload.startPrice,
                scheduledStartAt: action.payload.scheduledStartAt || null,
                startAt: null,
                endAt: null,
                status: 'pending',
                winnerId: null,
                winnerConfirmed: false,
                paymentId: null,
                paymentDueAt: null,
                winnerAttempt: 0,
                paymentDefaultedUserIds: [],
                winnerHistory: [],
                settledAt: null,
              }
            : product
        ),
        audits: [createAudit(action.actor, 'product_updated', 'product', action.productId, 'Барааны мэдээлэл шинэчилсэн.'), ...state.audits],
      };

    case 'DELETE_PRODUCT':
      return {
        ...state,
        products: state.products.filter(product => product.id !== action.productId),
        bids: state.bids.filter(bid => bid.productId !== action.productId),
        payments: state.payments.filter(payment => payment.productId !== action.productId),
        auctionRegistrations: (state.auctionRegistrations || []).filter(item => item.productId !== action.productId),
        audits: [createAudit(action.actor, 'product_deleted', 'product', action.productId, 'Барааг устгасан.'), ...state.audits],
      };

    case 'REGISTER_FOR_AUCTION': {
      const product = state.products.find(item => item.id === action.productId);
      const user = state.users.find(item => item.id === action.actor.id);
      const existingRegistration = getAuctionRegistration(state, action.productId, action.actor.id);
      if (
        !product || product.status !== 'approved' || product.ownerId === action.actor.id ||
        !user || user.role !== 'user' || (user.status && user.status !== 'active') ||
        Number(product.endAt || 0) <= now ||
        getWalletAvailableAmount(state, user.id) < Number(action.depositAmount || 0) ||
        (existingRegistration && (isAlreadyJoined(existingRegistration) || existingRegistration.status === 'applied'))
      ) {
        return state;
      }

      return {
        ...state,
        users: state.users.map(user =>
          user.id === action.actor.id
            ? {
                ...user,
                walletBalance: Math.max(0, Number(user.walletBalance || 0) - Number(action.depositAmount || 0)),
                savedProductIds: uniq([...(user.savedProductIds || []), action.productId]),
              }
            : user
        ),
        auctionRegistrations: [
          {
            id: createId('auction-reg'),
            productId: action.productId,
            userId: action.actor.id,
            depositAmount: Number(action.depositAmount || 0),
            status: 'active',
            createdAt: now,
            settledAt: null,
          },
          ...(state.auctionRegistrations || []).filter(
            item => !(item.productId === action.productId && item.userId === action.actor.id)
          ),
        ],
        walletTransactions: [
          {
            id: createId('wallet-tx'),
            userId: action.actor.id,
            type: 'auction_deposit',
            direction: 'debit',
            amount: Number(action.depositAmount || 0),
            referenceId: action.productId,
            createdAt: now,
          },
          ...(state.walletTransactions || []),
        ],
        notifications: [
          ...state.notifications,
          createNotification(
            action.actor.id,
            'Дуудлагад бүртгүүллээ',
            `Барьцаа ${Number(action.depositAmount || 0).toLocaleString('mn-MN')}₮ хэтэвчнээс хасагдлаа.`,
            'auction'
          ),
        ],
        audits: [createAudit(action.actor, 'auction_registered', 'product', action.productId, 'Дуудлагад оролцох барьцаа төлсөн.'), ...state.audits],
      };
    }

    case 'PLACE_BID': {
      const targetProduct = state.products.find(product => product.id === action.productId);
      const bidder = state.users.find(user => user.id === action.actor.id);
      const registration = getActiveAuctionRegistration(state, action.productId, action.actor.id);
      if (validateBid({ product: targetProduct, bidder, registration, amount: action.amount, now })) {
        return state;
      }
      const previousHighestBid = getHighestBid(state.bids, action.productId);
      const nextNotifications = [...state.notifications];
      const bidRisk = action.risk || { score: 0, level: BID_RISK_LEVELS.low, flags: [], reviewed: true };

      if (previousHighestBid && previousHighestBid.userId !== action.actor.id) {
        nextNotifications.push(
          createNotification(
            previousHighestBid.userId,
            'Таны үнийг давлаа',
            `“${targetProduct.title}” бараанд илүү өндөр санал тавигдлаа.`,
            'bid'
          )
        );
      }

      nextNotifications.push(
        createNotification(
          targetProduct.ownerId,
          'Шинэ үнэ санал ирлээ',
          `“${targetProduct.title}” бараанд ${action.amount.toLocaleString('mn-MN')}₮ санал тавигдлаа.`,
          'bid'
        )
      );

      if (bidRisk.level !== BID_RISK_LEVELS.low) {
        state.users
          .filter(user => user.role === 'admin')
          .forEach(admin => {
            nextNotifications.push(
              createNotification(
                admin.id,
                'Эрсдэлтэй санал илэрлээ',
                `"${targetProduct.title}" бараанд ${action.amount.toLocaleString('mn-MN')}₮ санал ${bidRisk.score}/100 эрсдэлийн оноотой бүртгэгдлээ.`,
                'risk'
              )
            );
          });
      }

      return {
        ...state,
        users: state.users.map(user =>
          user.id === action.actor.id
            ? {
                ...user,
                savedProductIds: uniq([...(user.savedProductIds || []), action.productId]),
              }
            : user
        ),
        bids: [
          {
            id: createId('bid'),
            productId: action.productId,
            userId: action.actor.id,
            amount: action.amount,
            depositAmount: action.depositAmount,
            riskScore: bidRisk.score,
            riskLevel: bidRisk.level,
            riskFlags: bidRisk.flags,
            reviewStatus: bidRisk.reviewed ? 'clear' : 'flagged',
            createdAt: now,
          },
          ...state.bids,
        ],
        products: state.products.map(product =>
          product.id === action.productId
            ? {
                ...product,
                currentPrice: action.amount,
              }
            : product
        ),
        notifications: nextNotifications,
        audits: [
          createAudit(
            action.actor,
            bidRisk.level === BID_RISK_LEVELS.low ? 'bid_placed' : 'bid_flagged',
            'product',
            action.productId,
            bidRisk.level === BID_RISK_LEVELS.low
              ? 'Үнэ санал тавьсан.'
              : `Эрсдэлтэй санал бүртгэгдсэн. Оноо: ${bidRisk.score}/100, flags: ${bidRisk.flags.join(', ')}.`
          ),
          ...state.audits,
        ],
      };
    }

    case 'SET_USER_STATUS':
      return {
        ...state,
        users: state.users.map(user =>
          user.id === action.userId
            ? {
                ...user,
                status: action.status,
              }
            : user
        ),
        notifications: [
          ...state.notifications,
          createNotification(
            action.userId,
            action.status === 'active' ? 'Таны эрх сэргээгдлээ' : 'Таны эрх хориглогдлоо',
            action.status === 'active'
              ? 'Системд дахин хэвийн нэвтрэх боломжтой боллоо.'
              : 'Админ таны бүртгэлийг хориглолоо.',
            'user'
          ),
        ],
        audits: [
          createAudit(
            action.actor,
            action.status === 'active' ? 'user_activated' : 'user_suspended',
            'user',
            action.userId,
            'Хэрэглэгчийн төлөв шинэчилсэн.'
          ),
          ...state.audits,
        ],
      };

    case 'REVIEW_PRODUCT': {
      const targetProduct = state.products.find(product => product.id === action.productId);
      const approved = action.decision === 'approved';
      const scheduledStartAt = Number(targetProduct?.scheduledStartAt || 0);
      const auctionStartAt = approved && scheduledStartAt > now ? scheduledStartAt : now;
      const approvedStatus = approved && auctionStartAt > now ? 'scheduled' : 'approved';
      const announcementNotifications = approved
        ? state.users
            .filter(user => user.role === 'user' && user.status === 'active' && user.id !== targetProduct.ownerId)
            .map(user =>
              createNotification(
                user.id,
                approvedStatus === 'scheduled' ? 'Шинэ дуудлага худалдаа товлогдлоо' : 'Шинэ дуудлага худалдаа эхэллээ',
                approvedStatus === 'scheduled'
                  ? `"${targetProduct.title}" бараа ${new Date(auctionStartAt).toLocaleString('mn-MN')} цагт эхэлнэ.`
                  : `"${targetProduct.title}" бараа одоо үнэ санал авч байна.`,
                'auction'
              )
            )
        : [];

      return {
        ...state,
        products: state.products.map(product =>
          product.id === action.productId
            ? {
                ...product,
                status: approved ? approvedStatus : 'rejected',
                startAt: approved ? auctionStartAt : null,
                endAt: approved ? auctionStartAt + product.durationHours * 60 * 60 * 1000 : null,
                currentPrice: product.startPrice,
                winnerId: null,
                winnerConfirmed: false,
                paymentId: null,
                paymentDueAt: null,
                winnerAttempt: 0,
                paymentDefaultedUserIds: [],
                winnerHistory: [],
                settledAt: null,
              }
            : product
        ),
        notifications: [
          ...state.notifications,
          createNotification(
            targetProduct.ownerId,
            approved ? 'Бараа батлагдлаа' : 'Бараа татгалзлаа',
            approved
              ? approvedStatus === 'scheduled'
                ? `"${targetProduct.title}" бараа батлагдлаа. Дуудлага ${new Date(auctionStartAt).toLocaleString('mn-MN')} цагт эхэлнэ.`
                : `"${targetProduct.title}" бараа Marketplace дээр идэвхтэй боллоо.`
              : `"${targetProduct.title}" барааг засварлаад дахин илгээж болно.`,
            'review'
          ),
          ...announcementNotifications,
        ],
        audits: [
          createAudit(
            action.actor,
            approved ? 'product_approved' : 'product_rejected',
            'product',
            action.productId,
            'Барааны төлөв шинэчилсэн.'
          ),
          ...state.audits,
        ],
      };
    }

    case 'REMOVE_PRODUCT': {
      const targetProduct = state.products.find(product => product.id === action.productId);
      if (!targetProduct) return state;
      const refundState = refundCancelledDeposits({
        productId: action.productId,
        registrations: state.auctionRegistrations || [],
        walletTransactions: state.walletTransactions || [],
        now,
      });

      return {
        ...state,
        users: state.users.map(user => refundState.credits[user.id]
          ? { ...user, walletBalance: Number(user.walletBalance || 0) + refundState.credits[user.id] }
          : user),
        products: state.products.filter(product => product.id !== action.productId),
        bids: state.bids.filter(bid => bid.productId !== action.productId),
        payments: state.payments.filter(payment => payment.productId !== action.productId),
        auctionRegistrations: refundState.registrations,
        walletTransactions: refundState.walletTransactions,
        notifications: [
          ...state.notifications,
          createNotification(
            targetProduct.ownerId,
            'Барааг системээс хаслаа',
            `“${targetProduct.title}” барааг админ системээс устгасан.`,
            'review'
          ),
        ],
        audits: [createAudit(action.actor, 'product_removed', 'product', action.productId, 'Админ барааг устгасан.'), ...state.audits],
      };
    }

    case 'CREATE_WALLET_TOPUP':
      return {
        ...state,
        walletTopups: [action.topup, ...(state.walletTopups || [])],
      };

    case 'SET_WALLET_TOPUP_CHECKOUT':
      return {
        ...state,
        walletTopups: (state.walletTopups || []).map(item =>
          item.id === action.topupId
            ? {
                ...item,
                checkoutProvider: action.checkout.provider || 'byl',
                checkoutMethod: action.checkout.method || 'hosted',
                checkoutId: action.checkout.id,
                checkoutUrl: action.checkout.url,
                checkoutStatus: action.checkout.status || item.checkoutStatus || 'open',
                checkoutExpiresAt: action.checkout.expiresAt || item.checkoutExpiresAt || null,
                checkoutLastCheckedAt: now,
              }
            : item
        ),
      };

    case 'SYNC_WALLET_TOPUP_CHECKOUT':
      return {
        ...state,
        walletTopups: (state.walletTopups || []).map(item =>
          item.id === action.topupId
            ? {
                ...item,
                checkoutProvider: action.checkout.provider || item.checkoutProvider || 'byl',
                checkoutMethod: action.checkout.method || item.checkoutMethod || 'hosted',
                checkoutId: action.checkout.id || item.checkoutId || null,
                checkoutUrl: action.checkout.url || item.checkoutUrl || null,
                checkoutStatus: action.checkout.status || item.checkoutStatus || 'open',
                checkoutExpiresAt: action.checkout.expiresAt || item.checkoutExpiresAt || null,
                checkoutLastCheckedAt: now,
              }
            : item
        ),
      };

    case 'COMPLETE_WALLET_TOPUP': {
      const topup = (state.walletTopups || []).find(item => item.id === action.topupId);

      if (!topup || topup.status === 'complete') {
        return state;
      }

      return {
        ...state,
        users: state.users.map(user =>
          user.id === topup.userId
            ? {
                ...user,
                walletBalance: Number(user.walletBalance || 0) + Number(topup.amount || 0),
              }
            : user
        ),
        walletTopups: (state.walletTopups || []).map(item =>
          item.id === action.topupId
            ? {
                ...item,
                status: 'complete',
                completedAt: now,
                checkoutStatus: 'complete',
              }
            : item
        ),
        walletTransactions: [
          {
            id: createId('wallet-tx'),
            userId: topup.userId,
            type: 'topup',
            direction: 'credit',
            amount: Number(topup.amount || 0),
            referenceId: topup.id,
            createdAt: now,
          },
          ...(state.walletTransactions || []),
        ],
        notifications: [
          ...state.notifications,
          createNotification(
            topup.userId,
            'Төлбөр амжилттай',
            `${Number(topup.amount || 0).toLocaleString('mn-MN')}₮ үлдэгдэлд нэмэгдлээ.`,
            'payment'
          ),
        ],
      };
    }

    case 'WALLET_WITHDRAW': {
      const withdrawUser = state.users.find(user => user.id === action.userId);

      if (!withdrawUser) {
        return state;
      }

      return {
        ...state,
        users: state.users.map(user =>
          user.id === action.userId
            ? { ...user, walletBalance: Number(user.walletBalance || 0) - action.amount }
            : user
        ),
        walletTransactions: [
          {
            id: createId('wallet-tx'),
            userId: action.userId,
            type: 'withdraw',
            direction: 'debit',
            amount: action.amount,
            referenceId: null,
            createdAt: now,
          },
          ...(state.walletTransactions || []),
        ],
        notifications: [
          ...state.notifications,
          createNotification(
            action.userId,
            'Үлдэгдлээс гаргалт',
            `${action.amount.toLocaleString('mn-MN')}₮ үлдэгдлээс гаргалаа.`,
            'payment'
          ),
        ],
      };
    }

    case 'CONFIRM_WINNER': {
      const targetProduct = state.products.find(product => product.id === action.productId);
      const paymentId = targetProduct.paymentId || createId('payment');
      const existingPayment = state.payments.find(payment => payment.id === paymentId);
      const nextAttempt = Math.max(1, Number(targetProduct.winnerAttempt || 0));
      const winnerRegistration = getActiveAuctionRegistration(state, targetProduct.id, targetProduct.winnerId);
      const depositAppliedAmount = Number(winnerRegistration?.depositAmount || existingPayment?.depositAppliedAmount || 0);
      const payableAmount = Math.max(0, Number(targetProduct.currentPrice || 0) - depositAppliedAmount);
      const freshPayment = {
        ...createPayment({
          product: targetProduct,
          buyerId: targetProduct.winnerId,
          amount: payableAmount,
          now,
          method: 'auction',
          attempt: nextAttempt,
        }),
        id: paymentId,
        totalAmount: Number(targetProduct.currentPrice || 0),
        depositAppliedAmount,
      };
      const activeDueAt = getPaymentDueAt(existingPayment) || freshPayment.dueAt;
      const activeAttempt = Number(existingPayment?.attempt || nextAttempt);
      const nextPayments = existingPayment
        ? state.payments.map(payment =>
            payment.id === paymentId
              ? {
                  ...payment,
                  status: payment.status === 'confirmed' ? 'confirmed' : 'awaiting',
                  buyerId: targetProduct.winnerId,
                  sellerId: targetProduct.ownerId,
                  amount: payableAmount,
                  totalAmount: Number(targetProduct.currentPrice || 0),
                  depositAppliedAmount,
                  dueAt: activeDueAt,
                  expiredAt: null,
                }
              : payment
          )
        : [freshPayment, ...state.payments];

      return {
        ...state,
        products: state.products.map(product =>
          product.id === action.productId
            ? {
                ...product,
                winnerConfirmed: true,
                paymentId,
                paymentDueAt: activeDueAt,
                winnerAttempt: activeAttempt,
                paymentDefaultedUserIds: product.paymentDefaultedUserIds || [],
                winnerHistory: product.winnerHistory || [],
              }
            : product
        ),
        payments: nextPayments,
        auctionRegistrations: (state.auctionRegistrations || []).map(item =>
          winnerRegistration && item.id === winnerRegistration.id
            ? {
                ...item,
                status: 'applied',
                settledAt: now,
              }
            : item
        ),
        notifications: [
          ...state.notifications,
          createNotification(
            targetProduct.winnerId,
            'Ялалт баталгаажлаа',
            `“${targetProduct.title}” барааны төлбөрийг 3 хоногийн дотор хийнэ үү.`,
            'payment'
          ),
          createNotification(
            targetProduct.ownerId,
            'Ялагч баталгаажлаа',
            `“${targetProduct.title}” барааны ялагч админаар баталгаажлаа. Төлбөрийн хугацаа 3 хоног.`,
            'payment'
          ),
        ],
        audits: [createAudit(action.actor, 'winner_confirmed', 'product', action.productId, 'Ялагчийг баталгаажуулсан.'), ...state.audits],
      };
    }

    case 'PAY_WITH_WALLET': {
      const payment = state.payments.find(item => item.id === action.paymentId);
      const product = payment ? state.products.find(item => item.id === payment.productId) : null;
      if (!payment || !product || product.paymentId !== payment.id || payment.status !== 'awaiting' || isPaymentPastDue(payment, now)) {
        return state;
      }
      const adminIds = state.users.filter(user => user.role === 'admin').map(user => user.id);

      return {
        ...state,
        users: state.users.map(user =>
          user.id === payment.buyerId
            ? {
                ...user,
                walletBalance: Math.max(0, Number(user.walletBalance || 0) - Number(payment.amount || 0)),
                totalWins: Number(user.totalWins || 0) + 1,
                totalPaid: Number(user.totalPaid || 0) + 1,
              }
            : user
        ),
        payments: state.payments.map(item =>
          item.id === action.paymentId
            ? {
                ...item,
                status: 'paid',
                paidAt: now,
                paymentSource: 'balance',
              }
            : item
        ),
        walletTransactions: [
          {
            id: createId('wallet-tx'),
            userId: payment.buyerId,
            type: 'bid_payment',
            direction: 'debit',
            amount: Number(payment.amount || 0),
            referenceId: payment.id,
            createdAt: now,
          },
          ...(state.walletTransactions || []),
        ],
        notifications: [
          ...state.notifications,
          ...adminIds.map(adminId =>
            createNotification(
              adminId,
              'Төлбөр хийгдлээ',
              `“${product.title}” барааны төлбөр үлдэгдлээр төлөгдсөн тул баталгаажуулна уу.`,
              'payment'
            )
          ),
          createNotification(
            payment.sellerId,
            'Худалдан авагч төлбөр төллөө',
            `“${product.title}” барааны төлбөр админы баталгаажуулалт хүлээж байна.`,
            'payment'
          ),
        ],
        audits: [createAudit(action.actor, 'wallet_payment_paid', 'payment', action.paymentId, 'Үлдэгдлээс төлбөр төлсөн.'), ...state.audits],
      };
    }

    case 'MARK_PAYMENT_PAID': {
      const payment = state.payments.find(item => item.id === action.paymentId);
      const product = payment ? state.products.find(item => item.id === payment.productId) : null;
      if (!payment || !product || product.paymentId !== payment.id || payment.status !== 'awaiting' || isPaymentPastDue(payment, now)) {
        return state;
      }
      const adminIds = state.users.filter(user => user.role === 'admin').map(user => user.id);

      return {
        ...state,
        users: state.users.map(user =>
          user.id === payment.buyerId
            ? {
                ...user,
                totalWins: Number(user.totalWins || 0) + 1,
                totalPaid: Number(user.totalPaid || 0) + 1,
              }
            : user
        ),
        payments: state.payments.map(item =>
          item.id === action.paymentId
            ? {
                ...item,
                status: 'paid',
                paidAt: now,
                paymentSource: item.paymentSource || 'card',
                checkoutStatus: 'complete',
              }
            : item
        ),
        notifications: [
          ...state.notifications,
          ...adminIds.map(adminId =>
            createNotification(
              adminId,
              'Төлбөр хийгдлээ',
              `“${product.title}” барааны төлбөрийг хэрэглэгч хийсэн тул баталгаажуулна уу.`,
              'payment'
            )
          ),
          createNotification(
            payment.sellerId,
            'Худалдан авагч төлбөр хийлээ',
            `“${product.title}” барааны төлбөр админ баталгаажуулалт хүлээж байна.`,
            'payment'
          ),
        ],
        audits: [createAudit(action.actor, 'payment_marked_paid', 'payment', action.paymentId, 'Төлбөр хийснийг тэмдэглэсэн.'), ...state.audits],
      };
    }

    case 'SET_PAYMENT_CHECKOUT': {
      const payment = state.payments.find(item => item.id === action.paymentId);
      const product = payment ? state.products.find(item => item.id === payment.productId) : null;
      if (!payment || !product || product.paymentId !== payment.id || payment.status !== 'awaiting' || isPaymentPastDue(payment, now)) {
        return state;
      }

      return {
        ...state,
        payments: state.payments.map(item =>
          item.id === action.paymentId
            ? {
                ...item,
                checkoutProvider: action.checkout.provider || 'byl',
                checkoutMethod: action.checkout.method || 'qpay',
                checkoutId: action.checkout.id,
                checkoutUrl: action.checkout.url,
                checkoutStatus: action.checkout.status || item.checkoutStatus || 'open',
                checkoutExpiresAt: action.checkout.expiresAt || item.checkoutExpiresAt || null,
                checkoutLastCheckedAt: now,
              }
            : item
        ),
      };
    }

    case 'SYNC_PAYMENT_CHECKOUT': {
      const payment = state.payments.find(item => item.id === action.paymentId);
      const product = payment ? state.products.find(item => item.id === payment.productId) : null;
      if (!payment || !product || product.paymentId !== payment.id || payment.status !== 'awaiting') {
        return state;
      }

      return {
        ...state,
        payments: state.payments.map(item =>
          item.id === action.paymentId
            ? {
                ...item,
                checkoutProvider: action.checkout.provider || item.checkoutProvider || 'byl',
                checkoutMethod: action.checkout.method || item.checkoutMethod || 'qpay',
                checkoutId: action.checkout.id || item.checkoutId || null,
                checkoutUrl: action.checkout.url || item.checkoutUrl || null,
                checkoutStatus: action.checkout.status || item.checkoutStatus || 'open',
                checkoutExpiresAt: action.checkout.expiresAt || item.checkoutExpiresAt || null,
                checkoutLastCheckedAt: now,
              }
            : item
        ),
      };
    }

    case 'CONFIRM_PAYMENT': {
      const payment = state.payments.find(item => item.id === action.paymentId);
      const product = payment ? state.products.find(item => item.id === payment.productId) : null;
      if (!payment || !product || product.paymentId !== payment.id || payment.status !== 'paid') {
        return state;
      }
      const shouldCreditSellerWallet = true;
      const sellerCreditAmount = Number(payment.totalAmount || 0) > 0
        ? Number(payment.totalAmount || 0)
        : Number(payment.amount || 0) + Number(payment.depositAppliedAmount || 0);

      return {
        ...state,
        users: state.users.map(user =>
          shouldCreditSellerWallet && user.id === payment.sellerId
            ? {
                ...user,
                walletBalance: Number(user.walletBalance || 0) + sellerCreditAmount,
              }
            : {
                ...user,
                walletBalance: Number(user.walletBalance || 0) + (state.auctionRegistrations || [])
                  .filter(item => item.productId === payment.productId && item.status === 'active' && item.userId === user.id)
                  .reduce((sum, item) => sum + Number(item.depositAmount || 0), 0),
              }
        ),
        payments: state.payments.map(item =>
          item.id === action.paymentId
            ? {
                ...item,
                status: 'confirmed',
                confirmedAt: now,
              }
            : item
        ),
        products: state.products.map(item =>
          item.id === payment.productId
            ? {
                ...item,
                status: 'sold',
              }
            : item
        ),
        auctionRegistrations: (state.auctionRegistrations || []).map(item =>
          item.productId === payment.productId && item.status === 'active'
            ? {
                ...item,
                status: 'refunded',
                settledAt: now,
              }
            : item
        ),
        walletTransactions: shouldCreditSellerWallet
          ? [
              {
                id: createId('wallet-tx'),
                userId: payment.sellerId,
                type: 'sale_credit',
                direction: 'credit',
                amount: sellerCreditAmount,
                referenceId: payment.id,
                createdAt: now,
              },
              ...(state.auctionRegistrations || [])
                .filter(item => item.productId === payment.productId && item.status === 'active')
                .map(item => ({
                  id: createId('wallet-tx'),
                  userId: item.userId,
                  type: 'auction_deposit_refund',
                  direction: 'credit',
                  amount: Number(item.depositAmount || 0),
                  referenceId: item.productId,
                  createdAt: now,
                })),
              ...(state.walletTransactions || []),
            ]
          : state.walletTransactions || [],
        notifications: [
          ...state.notifications,
          createNotification(
            payment.buyerId,
            'Төлбөр баталгаажлаа',
            `“${product.title}” барааны худалдан авалт амжилттай дууслаа.`,
            'payment'
          ),
          createNotification(
            payment.sellerId,
            'Борлуулалт баталгаажлаа',
            `“${product.title}” барааны төлбөр баталгаажлаа.`,
            'payment'
          ),
        ],
        audits: [createAudit(action.actor, 'payment_confirmed', 'payment', action.paymentId, 'Төлбөр баталгаажуулсан.'), ...state.audits],
      };
    }

    case 'SUBMIT_FEEDBACK': {
      const feedback = {
        id: createId('feedback'),
        userId: action.actor.id,
        type: action.feedbackType,
        message: action.message,
        status: 'new',
        createdAt: now,
      };
      const adminNotifications = state.users
        .filter(user => user.role === 'admin')
        .map(user =>
          createNotification(
            user.id,
            'Шинэ санал хүсэлт ирлээ',
            `“${action.feedbackType === 'complaint' ? 'Гомдол' : 'Санал'}” төрөлтэй шинэ хүсэлт ирлээ.`,
            'feedback'
          )
        );

      return {
        ...state,
        feedbacks: [feedback, ...state.feedbacks],
        notifications: [...state.notifications, ...adminNotifications],
        audits: [createAudit(action.actor, 'feedback_submitted', 'feedback', feedback.id, 'Санал хүсэлт илгээсэн.'), ...state.audits],
      };
    }

    case 'RESOLVE_FEEDBACK': {
      const feedback = state.feedbacks.find(item => item.id === action.feedbackId);

      return {
        ...state,
        feedbacks: state.feedbacks.map(item =>
          item.id === action.feedbackId
            ? {
                ...item,
                status: action.status,
              }
            : item
        ),
        notifications: [
          ...state.notifications,
          createNotification(
            feedback.userId,
            'Таны санал хүсэлтийг шинэчиллээ',
            `Таны хүсэлтийн төлөв: ${action.status === 'resolved' ? 'шийдвэрлэсэн' : 'шалгаж байна'}.`,
            'feedback'
          ),
        ],
        audits: [createAudit(action.actor, 'feedback_updated', 'feedback', action.feedbackId, 'Санал хүсэлтийн төлөв шинэчилсэн.'), ...state.audits],
      };
    }

    case 'CREATE_ANNOUNCEMENT': {
      const announcement = {
        id: createId('announce'),
        title: action.title,
        message: action.message,
        createdAt: now,
        audience: 'all',
      };
      const notifications = state.users
        .filter(user => user.role === 'user' && user.status === 'active')
        .map(user => createNotification(user.id, action.title, action.message, 'announcement'));

      return {
        ...state,
        announcements: [announcement, ...state.announcements],
        notifications: [...state.notifications, ...notifications],
        audits: [createAudit(action.actor, 'announcement_created', 'announcement', announcement.id, 'Зарлал үүсгэсэн.'), ...state.audits],
      };
    }

    case 'MARK_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map(notification =>
          notification.userId === action.userId
            ? { ...notification, read: true }
            : notification
        ),
      };

    case 'MARK_NOTIFICATION_READ':
      return {
        ...state,
        notifications: state.notifications.map(notification =>
          notification.id === action.notificationId
            ? { ...notification, read: true }
            : notification
        ),
      };

    case 'MARK_NOTIFICATION_UNREAD':
      return {
        ...state,
        notifications: state.notifications.map(notification =>
          notification.id === action.notificationId
            ? { ...notification, read: false }
            : notification
        ),
      };

    case 'DELETE_NOTIFICATION':
      return {
        ...state,
        notifications: state.notifications.filter(
          notification => notification.id !== action.notificationId
        ),
      };

    case 'CLEAR_AUDITS':
      return {
        ...state,
        audits: [],
      };

    case 'TOGGLE_WATCHLIST': {
      const saved = state.users.find(u => u.id === action.userId)?.savedProductIds || [];
      const isSaved = saved.includes(action.productId);
      const watchProduct = state.products.find(p => p.id === action.productId);

      let watchNotification = null;
      if (!isSaved && watchProduct) {
        let timeMsg = '';
        if (watchProduct.endAt && watchProduct.endAt > now) {
          const diff = watchProduct.endAt - now;
          const days = Math.floor(diff / 86400000);
          const hours = Math.floor((diff % 86400000) / 3600000);
          const minutes = Math.floor((diff % 3600000) / 60000);
          if (days > 0) {
            timeMsg = `${days} өдөр ${hours} цаг үлдлээ.`;
          } else if (hours > 0) {
            timeMsg = `${hours} цаг ${minutes} минут үлдлээ.`;
          } else {
            timeMsg = `${minutes} минут үлдлээ.`;
          }
        } else if (watchProduct.status === 'pending') {
          timeMsg = 'Бараа хянагдаж байна, батлагдсаны дараа эхэлнэ.';
        } else {
          timeMsg = 'Дуудлага дууссан байна.';
        }
        watchNotification = createNotification(
          action.userId,
          'Бараа хадгалагдлаа',
          `"${watchProduct.title}" — ${timeMsg}`,
          'info'
        );
      }

      return {
        ...state,
        users: state.users.map(u =>
          u.id === action.userId
            ? {
                ...u,
                savedProductIds: isSaved
                  ? saved.filter(id => id !== action.productId)
                  : [action.productId, ...saved],
              }
            : u
        ),
        notifications: watchNotification
          ? [...state.notifications, watchNotification]
          : state.notifications,
      };
    }


    case 'SET_AUTO_BID': {
      const existingAutoBids = (state.autoBids || []).filter(
        ab => !(ab.userId === action.userId && ab.productId === action.productId)
      );
      const newAutoBid = {
        id: createId('autobid'),
        userId: action.userId,
        productId: action.productId,
        maxAmount: action.maxAmount,
        createdAt: now,
        active: true,
      };
      return {
        ...state,
        autoBids: [newAutoBid, ...existingAutoBids],
      };
    }

    case 'REMOVE_AUTO_BID':
      return {
        ...state,
        autoBids: (state.autoBids || []).filter(
          ab => !(ab.userId === action.userId && ab.productId === action.productId)
        ),
      };

    case 'ASK_QUESTION': {
      const question = {
        id: createId('question'),
        productId: action.productId,
        userId: action.userId,
        question: action.question,
        answer: null,
        createdAt: now,
        answeredAt: null,
      };
      const product = state.products.find(p => p.id === action.productId);
      const ownerNotif = product
        ? createNotification(
            product.ownerId,
            'Барааны талаар шинэ асуулт ирлээ',
            `"${product.title}" барааны талаар асуулт тавигдлаа.`,
            'system'
          )
        : null;
      return {
        ...state,
        questions: [question, ...(state.questions || [])],
        notifications: ownerNotif ? [...state.notifications, ownerNotif] : state.notifications,
      };
    }

    case 'ANSWER_QUESTION': {
      const product = state.products.find(p =>
        (state.questions || []).find(q => q.id === action.questionId)?.productId === p.id
      );
      const askedBy = (state.questions || []).find(q => q.id === action.questionId)?.userId;
      const askerNotif = askedBy && product
        ? createNotification(
            askedBy,
            'Асуултад хариу ирлээ',
            `"${product.title}" барааны асуултад хариулт нэмэгдлээ.`,
            'system'
          )
        : null;
      return {
        ...state,
        questions: (state.questions || []).map(q =>
          q.id === action.questionId
            ? { ...q, answer: action.answer, answeredAt: now }
            : q
        ),
        notifications: askerNotif ? [...state.notifications, askerNotif] : state.notifications,
      };
    }

    case 'RATE_SELLER': {
      const existingRating = (state.sellerRatings || []).find(
        r => r.raterId === action.raterId && r.productId === action.productId
      );
      if (existingRating) return state;
      const rating = {
        id: createId('rating'),
        productId: action.productId,
        raterId: action.raterId,
        sellerId: action.sellerId,
        rating: action.rating,
        comment: action.comment || '',
        createdAt: now,
      };
      return {
        ...state,
        sellerRatings: [rating, ...(state.sellerRatings || [])],
      };
    }

    case 'SET_PRICE_ALERT': {
      const existing = (state.priceAlerts || []).filter(
        a => !(a.userId === action.userId && a.productId === action.productId)
      );
      const alert = {
        id: createId('alert'),
        userId: action.userId,
        productId: action.productId,
        targetPrice: action.targetPrice,
        createdAt: now,
        triggered: false,
      };
      return {
        ...state,
        priceAlerts: [alert, ...existing],
      };
    }

    case 'REMOVE_PRICE_ALERT':
      return {
        ...state,
        priceAlerts: (state.priceAlerts || []).filter(
          a => !(a.userId === action.userId && a.productId === action.productId)
        ),
      };

    case 'BUY_NOW': {
      const buyNowProduct = state.products.find(p => p.id === action.productId);
      const buyer = state.users.find(user => user.id === action.buyerId);
      if (
        !buyNowProduct || !buyNowProduct.buyNowPrice || buyNowProduct.status !== 'approved' ||
        buyNowProduct.ownerId === action.buyerId || !buyer || buyer.role !== 'user' || (buyer.status && buyer.status !== 'active')
      ) return state;
      const buyNowPayment = createPayment({
        product: buyNowProduct,
        buyerId: action.buyerId,
        amount: buyNowProduct.buyNowPrice,
        now,
        method: 'buy_now',
        attempt: 1,
      });
      const buyNowNotifications = [
        createNotification(
          buyNowProduct.ownerId,
          'Бараа "Шууд авах" үнээр авагдлаа',
          `"${buyNowProduct.title}" барааг ${buyNowProduct.buyNowPrice.toLocaleString('mn-MN')}₮-ээр авах хүсэлт ирлээ.`,
          'auction'
        ),
        createNotification(
          action.buyerId,
          'Шууд авах амжилттай',
          `"${buyNowProduct.title}" барааг авах хүсэлт илгээгдлээ. Төлбөр хийнэ үү.`,
          'payment'
        ),
      ];
      return {
        ...state,
        products: state.products.map(p =>
          p.id === action.productId
            ? {
                ...p,
                status: 'ended',
                currentPrice: buyNowPayment.amount,
                winnerId: action.buyerId,
                winnerConfirmed: true,
                paymentId: buyNowPayment.id,
                paymentDueAt: buyNowPayment.dueAt,
                winnerAttempt: 1,
                paymentDefaultedUserIds: [],
                winnerHistory: [],
                settledAt: now,
              }
            : p
        ),
        payments: [buyNowPayment, ...state.payments],
        notifications: [...state.notifications, ...buyNowNotifications],
      };
    }

    case 'INCREMENT_VIEW_COUNT':
      return {
        ...state,
        products: state.products.map(p =>
          p.id === action.productId ? { ...p, viewCount: (p.viewCount || 0) + 1 } : p
        ),
      };

    default:
      return state;
  }
}

export function AuctionProvider({ children }) {
  const { colors, language } = useUi();
  const [state, dispatch] = useReducer(reducer, undefined, createSeedState);
  const [loaded, setLoaded] = useState(false);
  const [databaseReady, setDatabaseReady] = useState(false);
  const [developmentEmailCode, setDevelopmentEmailCode] = useState('');
  const stateRef = useRef(state);
  const serverEchoRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());
  const bootstrapInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  stateRef.current = state;

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  useEffect(() => subscribeAuthExpired(() => {
    dispatch({ type: 'LOGOUT' });
    Alert.alert(
      language === 'mn' ? 'Сесс дууслаа' : 'Session expired',
      language === 'mn' ? 'Дахин нэвтэрнэ үү.' : 'Please sign in again.'
    );
  }), [language]);

  const bootstrapDatabase = useCallback(async () => {
    if (bootstrapInFlightRef.current || databaseReady) {
      return false;
    }

    bootstrapInFlightRef.current = true;

    try {
      await initDatabase();
      if (!(await isSeeded())) {
        try {
          await seedDatabase(createSeedState());
        } catch (error) {
          if (!['DEMO_SEED_DISABLED', 'DEMO_SEED_PASSWORD_REQUIRED'].includes(error?.message)) throw error;
        }
      }

      // The API seeds an empty database once. Do not merge seed products on each
      // launch: users may have edited, sold, or deliberately removed those records.
      const persistedState = withoutPersistedSession(await loadState());
      let restoredUser = null;
      try {
        restoredUser = await restoreAuthSession();
      } catch (authError) {
        console.warn('[Auth] Сесс сэргээж чадсангүй:', authError.message);
      }

      if (!mountedRef.current) {
        return false;
      }

      dispatch({
        type: 'HYDRATE',
        payload: {
          ...persistedState,
          session: { currentUserId: restoredUser?.id || null },
          users: restoredUser && !persistedState.users.some(user => user.id === restoredUser.id)
            ? [restoredUser, ...persistedState.users]
            : persistedState.users.map(user => user.id === restoredUser?.id ? restoredUser : user),
        },
      });
      setDatabaseReady(true);
      return true;
    } catch (err) {
      console.error('[DB] Эхлүүлэхэд алдаа гарлаа:', err.message);
      return false;
    } finally {
      bootstrapInFlightRef.current = false;
      if (mountedRef.current) {
        setLoaded(true);
      }
    }
  }, [databaseReady]);

  useEffect(() => {
    bootstrapDatabase();
  }, [bootstrapDatabase]);

  useEffect(() => {
    if (databaseReady) {
      return undefined;
    }

    const retryId = setInterval(() => {
      bootstrapDatabase();
    }, 5000);

    return () => clearInterval(retryId);
  }, [bootstrapDatabase, databaseReady]);

  useEffect(() => {
    if (!loaded || !databaseReady || !state.session?.currentUserId) return;
    const snapshot = withoutPersistedSession(state);
    const fingerprint = JSON.stringify(snapshot);
    if (serverEchoRef.current === fingerprint) {
      serverEchoRef.current = null;
      return;
    }
    const persist = async () => {
      try {
        const latestSnapshot = withoutPersistedSession(stateRef.current);
        const latestFingerprint = JSON.stringify(latestSnapshot);
        if (serverEchoRef.current === latestFingerprint) {
          serverEchoRef.current = null;
          return;
        }
        const result = await saveState(latestSnapshot);
        if (result?.state && mountedRef.current) {
          if (JSON.stringify(withoutPersistedSession(stateRef.current)) !== latestFingerprint) return;
          const refreshed = { ...withoutPersistedSession(result.state), session: stateRef.current.session };
          serverEchoRef.current = JSON.stringify(withoutPersistedSession(refreshed));
          dispatch({ type: 'HYDRATE', payload: refreshed });
        }
      } catch (err) {
        console.error('[DB] Хадгалахад алдаа:', err.message);
        Alert.alert('Хадгалалт амжилтгүй', 'Өөрчлөлт хадгалагдсангүй. Дахин оролдоно уу.', [
          { text: 'Хаах', style: 'cancel' },
          { text: 'Дахин оролдох', onPress: () => { saveQueueRef.current = saveQueueRef.current.catch(() => {}).then(persist); } },
        ]);
      }
    };
    saveQueueRef.current = saveQueueRef.current.catch(() => {}).then(persist);
  }, [state, loaded, databaseReady]);

  useEffect(() => {
    const timerId = setInterval(() => {
      dispatch({ type: 'SYNC_LIFECYCLE' });
    }, 30000);

    return () => clearInterval(timerId);
  }, []);

  const currentUser = state.users.find(user => user.id === state.session.currentUserId) || null;

  const ensureSignedIn = () => {
    if (!stateRef.current.session.currentUserId) {
      throw new Error('Энэ үйлдлийг хийхийн тулд эхлээд нэвтэрнэ үү.');
    }
  };

  const ensureAdmin = () => {
    const user = stateRef.current.users.find(item => item.id === stateRef.current.session.currentUserId);

    if (!user || user.role !== 'admin') {
      throw new Error('Зөвхөн админ хэрэглэгч энэ үйлдлийг хийх боломжтой.');
    }

    return user;
  };

  const getCurrentActor = () => {
    ensureSignedIn();
    return stateRef.current.users.find(user => user.id === stateRef.current.session.currentUserId);
  };

  const ensureActiveUser = actor => {
    if (actor.role === 'user' && actor.status && actor.status !== 'active') {
      throw new Error('Your account is not active. Please contact support before using auction actions.');
    }
    if (actor.role === 'user' && actor.emailVerified === false) {
      const error = new Error('ACCOUNT_NOT_VERIFIED');
      error.code = 'ACCOUNT_NOT_VERIFIED';
      throw error;
    }
  };

  const login = async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const res = await authLogin(normalizedEmail, password);
    await setAuthTokens(res.token, res.refreshToken);
    try {
      await refreshState(res.user.id);
    } catch (error) {
      await setAuthTokens(null, null);
      throw error;
    }
    return res.user;
  };

  const register = async payload => {
    const name = payload.name.trim();
    const email = payload.email.trim().toLowerCase();
    const password = payload.password;
    const phone = payload.phone.trim();
    const address = payload.address?.trim?.() || '';

    if (!name || !email || !password || !phone) {
      throw new Error('Бүх талбарыг бөглөнө үү.');
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      const error = new Error('WEAK_PASSWORD');
      error.code = 'WEAK_PASSWORD';
      throw error;
    }

    const result = await authRegister({ name, email, password, phone, address });
    setDevelopmentEmailCode(result?.developmentCode || '');
    return result;
  };

  const verifyEmail = async (email, code) => {
    const res = await verifyEmailCode(email, code);
    await setAuthTokens(res.token, res.refreshToken);
    try {
      await refreshState(res.user.id);
    } catch (error) {
      await setAuthTokens(null, null);
      throw error;
    }
    setDevelopmentEmailCode('');
    return res.user;
  };

  const resendVerificationCode = async email => {
    const result = await resendEmailCode(email, 'verify_email');
    setDevelopmentEmailCode(result?.developmentCode || '');
    return result;
  };

  const requestPasswordResetCode = email => requestPasswordReset(email);

  const resendPasswordResetCode = email => resendEmailCode(email, 'password_reset');

  const verifyResetCode = (email, code) => verifyPasswordResetCode(email, code);

  const completePasswordReset = (email, code, password) =>
    resetPasswordRequest(email, code, password);

  const logout = async () => {
    await setAuthTokens(null, null);
    dispatch({ type: 'LOGOUT' });
  };

  const refreshState = async (currentUserId = stateRef.current.session?.currentUserId || null) => {
    const latestState = withoutPersistedSession(await loadState());
    const refreshedState = { ...latestState, session: { currentUserId } };
    serverEchoRef.current = JSON.stringify(withoutPersistedSession(refreshedState));
    dispatch({
      type: 'HYDRATE',
      payload: refreshedState,
    });
  };

  const updateProfile = payload => {
    const actor = getCurrentActor();
    const email = payload.email.trim().toLowerCase();

    if (!payload.name.trim() || !email || !payload.phone.trim() || !payload.address.trim()) {
      throw new Error('Нэр, и-мэйл, утас, хаягийг бүгдийг нь бөглөнө үү.');
    }

    const emailUsed = stateRef.current.users.some(
      user => user.id !== actor.id && user.email.toLowerCase() === email
    );

    if (emailUsed) {
      throw new Error('Өөр хэрэглэгч энэ и-мэйл хаягийг ашиглаж байна.');
    }

    dispatch({
      type: 'UPDATE_PROFILE',
      actor,
      userId: actor.id,
      payload: {
        name: payload.name.trim(),
        email,
        phone: payload.phone.trim(),
        address: payload.address.trim(),
        avatarUrl: payload.avatarUrl ?? actor.avatarUrl ?? '',
        paymentProfile: normalizePaymentProfile(payload.paymentProfile),
      },
    });
  };

  const createProduct = payload => {
    const actor = getCurrentActor();
    const isSpecialCategory = isSpecialListingCategory(payload.category);
    ensureActiveUser(actor);

    if (actor.role !== 'user') {
      throw new Error('Зөвхөн хэрэглэгч бараа байршуулах боломжтой.');
    }

    if (!payload.title.trim() || !payload.description.trim()) {
      throw new Error('Нэр болон тайлбараа бөглөнө үү.');
    }

    if (!payload.category) {
      throw new Error('Ангилал сонгоно уу.');
    }

    if (Number(payload.startPrice) <= 0) {
      throw new Error('Эхлэх үнэ 0-ээс их байх ёстой.');
    }

    dispatch({
      type: 'CREATE_PRODUCT',
      actor,
      payload: {
        title: normalizeProductTitle(payload.category, payload.title),
        description: payload.description?.trim() || '',
        category: payload.category,
        condition: payload.condition?.trim() || 'Тодорхойгүй',
        images: Array.isArray(payload.images) ? payload.images.filter(Boolean).slice(0, 5) : [],
        imageUrl: Array.isArray(payload.images) && payload.images[0] ? payload.images[0] : '',
        startPrice: Number(payload.startPrice),
        reservePrice: payload.reservePrice ? Number(payload.reservePrice) : null,
        buyNowPrice: payload.buyNowPrice ? Number(payload.buyNowPrice) : null,
        bidIncrement: payload.bidIncrement ? Number(payload.bidIncrement) : 1000,
        auctionType: payload.auctionType || 'english',
        shippingType: payload.shippingType || 'pickup',
        shippingCost: payload.shippingCost ? Number(payload.shippingCost) : 0,
        shippingNote: payload.shippingNote?.trim() || '',
        location: payload.location?.trim() || '',
        tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean).slice(0, 8) : [],
        specialIntent: payload.specialIntent || null,
        isFeatured: Boolean(payload.isFeatured),
        durationHours: Number(payload.durationHours),
        scheduledStartAt: payload.scheduledStartAt ? Number(payload.scheduledStartAt) : null,
      },
    });
  };

  const updateProduct = (productId, payload) => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(item => item.id === productId);
    const isSpecialCategory = isSpecialListingCategory(payload.category);

    if (!product || product.ownerId !== actor.id) {
      throw new Error('Зөвхөн өөрийн барааг засах боломжтой.');
    }

    if (!['pending', 'rejected', 'expired'].includes(product.status)) {
      throw new Error('Дуудлага эхэлсэн эсвэл борлуулалтын шатанд байгаа барааг засах боломжгүй.');
    }

    if ((stateRef.current.auctionRegistrations || []).some(item =>
      item.productId === productId && ['active', 'applied'].includes(item.status)
    )) {
      throw new Error('Оролцогчийн барьцаа шийдэгдээгүй тул барааг засах боломжгүй.');
    }

    if (stateRef.current.bids.some(bid => bid.productId === productId)) {
      throw new Error('Санал авсан барааг дахин засварлах боломжгүй.');
    }

    dispatch({
      type: 'UPDATE_PRODUCT',
      actor,
      productId,
      payload: {
        title: normalizeProductTitle(payload.category, payload.title),
        description: payload.description.trim(),
        category: payload.category,
        condition: payload.condition?.trim() || 'Тодорхойгүй',
        images: Array.isArray(payload.images) ? payload.images.filter(Boolean).slice(0, 5) : [],
        imageUrl: Array.isArray(payload.images) && payload.images[0] ? payload.images[0] : '',
        startPrice: Number(payload.startPrice),
        reservePrice: payload.reservePrice ? Number(payload.reservePrice) : null,
        buyNowPrice: payload.buyNowPrice ? Number(payload.buyNowPrice) : null,
        bidIncrement: payload.bidIncrement ? Number(payload.bidIncrement) : 1000,
        auctionType: payload.auctionType || 'english',
        shippingType: payload.shippingType || 'pickup',
        shippingCost: payload.shippingCost ? Number(payload.shippingCost) : 0,
        shippingNote: payload.shippingNote?.trim() || '',
        location: payload.location?.trim() || '',
        tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean).slice(0, 8) : [],
        durationHours: Number(payload.durationHours),
        scheduledStartAt: payload.scheduledStartAt ? Number(payload.scheduledStartAt) : null,
      },
    });
  };

  const deleteProduct = productId => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(item => item.id === productId);

    if (!product || product.ownerId !== actor.id) {
      throw new Error('Зөвхөн өөрийн барааг устгах боломжтой.');
    }

    if (!['pending', 'rejected', 'expired'].includes(product.status)) {
      throw new Error('Дуудлага эхэлсэн эсвэл борлуулалтын шатанд байгаа барааг устгах боломжгүй.');
    }

    if (stateRef.current.bids.some(bid => bid.productId === productId)) {
      throw new Error('Санал авсан барааг устгах боломжгүй.');
    }

    if ((stateRef.current.auctionRegistrations || []).some(item =>
      item.productId === productId && ['active', 'applied'].includes(item.status)
    )) {
      throw new Error('Оролцогчийн барьцааг буцаасны дараа барааг устгана уу.');
    }

    if (stateRef.current.payments.some(item =>
      item.productId === productId && ['awaiting', 'paid'].includes(item.status)
    )) {
      throw new Error('Төлбөр шийдэгдээгүй тул барааг устгах боломжгүй.');
    }

    dispatch({ type: 'DELETE_PRODUCT', actor, productId });
  };

  const registerForAuction = async productId => {
    const actor = getCurrentActor();
    ensureActiveUser(actor);
    if (actor.role !== 'user') {
      throw new Error('Зөвхөн хэрэглэгч дуудлага худалдаанд оролцоно.');
    }
    const result = await joinAuction(productId);
    await refreshState();
    return result;
  };

  const placeBid = (productId, amount) => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(item => item.id === productId);
    const nextBidAmount = Number(amount);
    ensureActiveUser(actor);

    if (actor.role !== 'user') {
      throw new Error('Зөвхөн хэрэглэгч үнэ санал болгох боломжтой.');
    }

    if (!product || product.status !== 'approved') {
      throw new Error('Энэ бараанд одоогоор санал тавих боломжгүй.');
    }

    if (product.ownerId === actor.id) {
      throw new Error('Өөрийн байршуулсан бараанд санал тавих боломжгүй.');
    }

    if (product.endAt <= Date.now()) {
      throw new Error('Энэ дуудлага худалдааны хугацаа дууссан байна.');
    }

    const minimumBidAmount = Number(product.currentPrice || 0) + Number(product.bidIncrement || 1000);

    if (nextBidAmount < minimumBidAmount) {
      throw new Error(`Доод тал нь ${minimumBidAmount.toLocaleString('mn-MN')}₮ санал оруулна уу.`);
    }

    const unpaidCount = Number(actor.totalUnpaid || 0);
    if (unpaidCount >= UNPAID_RESTRICT_THRESHOLD) {
      throw new Error(
        `Та ${unpaidCount} удаа төлбөр хийгээгүй тул дуудлагад оролцох эрх хязгаарлагдсан байна.`
      );
    }

    const registration = getActiveAuctionRegistration(stateRef.current, productId, actor.id);
    if (!registration) {
      throw new Error('Дуудлагад оролцохын өмнө бүртгүүлж барьцаагаа төлнө үү.');
    }

    const deposit = Number(registration.depositAmount || 0);
    const available = Number.POSITIVE_INFINITY;
    if (available < deposit) {
      throw new Error(
        `Барьцаа мөнгө хүрэлцэхгүй байна. Шаардлагатай: ${deposit.toLocaleString('mn-MN')}₮ (үнийн ${Math.round(getDepositRate(actor) * 100)}%). Хэтэвчний боломжит үлдэгдэл: ${available.toLocaleString('mn-MN')}₮.`
      );
    }

    const risk = createBidRiskAssessment({
      state: stateRef.current,
      product,
      actor,
      amount: nextBidAmount,
      now: Date.now(),
    });

    dispatch({ type: 'PLACE_BID', actor, productId, amount: nextBidAmount, depositAmount: deposit, risk });
  };

  const submitFeedback = (feedbackType, message) => {
    const actor = getCurrentActor();

    if (!message.trim()) {
      throw new Error('Санал хүсэлтийн агуулгыг бичнэ үү.');
    }

    dispatch({
      type: 'SUBMIT_FEEDBACK',
      actor,
      feedbackType,
      message: message.trim(),
    });
  };

  const setUserStatus = (userId, status) => {
    const actor = ensureAdmin();
    const targetUser = stateRef.current.users.find(user => user.id === userId);

    if (!targetUser || targetUser.role === 'admin') {
      throw new Error('Админ хэрэглэгчийн төлөвийг өөрчлөх боломжгүй.');
    }

    dispatch({ type: 'SET_USER_STATUS', actor, userId, status });
  };

  const reviewProduct = (productId, decision) => {
    const actor = ensureAdmin();
    dispatch({ type: 'REVIEW_PRODUCT', actor, productId, decision });
  };

  const removeProduct = async productId => {
    ensureAdmin();
    const result = await cancelProduct(productId);
    await refreshState();
    return result;
  };

  const confirmWinner = productId => {
    const actor = ensureAdmin();
    const product = stateRef.current.products.find(item => item.id === productId);

    if (!product?.winnerId) {
      throw new Error('Энэ бараанд баталгаажуулах ялагч алга.');
    }

    dispatch({ type: 'CONFIRM_WINNER', actor, productId });
  };

  const createWalletTopUp = amount => {
    const actor = getCurrentActor();
    const topupAmount = Math.round(Number(amount || 0));

    if (topupAmount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }

    const topup = {
      id: createId('wallet-topup'),
      userId: actor.id,
      amount: topupAmount,
      status: 'pending',
      createdAt: Date.now(),
      completedAt: null,
      checkoutId: null,
      checkoutUrl: null,
      checkoutStatus: null,
      checkoutExpiresAt: null,
      checkoutLastCheckedAt: null,
    };

    dispatch({ type: 'CREATE_WALLET_TOPUP', topup });
    stateRef.current = {
      ...stateRef.current,
      walletTopups: [topup, ...(stateRef.current.walletTopups || [])],
    };
    return topup;
  };

  const setWalletTopUpCheckout = (topupId, checkout) => {
    const actor = getCurrentActor();
    const topup = (stateRef.current.walletTopups || []).find(item => item.id === topupId);

    if (!topup || topup.userId !== actor.id) {
      throw new Error('Only the owner can update this payment.');
    }

    dispatch({ type: 'SET_WALLET_TOPUP_CHECKOUT', topupId, checkout });
  };

  const syncWalletTopUpCheckout = (topupId, checkout) => {
    const actor = getCurrentActor();
    const topup = (stateRef.current.walletTopups || []).find(item => item.id === topupId);

    if (!topup || topup.userId !== actor.id) {
      throw new Error('You do not have permission to check this payment.');
    }

    dispatch({ type: 'SYNC_WALLET_TOPUP_CHECKOUT', topupId, checkout });
  };

  const completeWalletTopUp = async topupId => {
    const actor = getCurrentActor();
    const topup = (stateRef.current.walletTopups || []).find(item => item.id === topupId);

    if (!topup || topup.userId !== actor.id) {
      throw new Error('You do not have permission to complete this payment.');
    }

    await refreshState();
  };

  const withdrawFromWallet = amount => {
    const actor = getCurrentActor();
    const withdrawAmount = Math.round(Number(amount || 0));

    if (withdrawAmount <= 0) {
      throw new Error('Гаргах дүн 0-ээс их байх ёстой.');
    }

    const available = getWalletAvailableAmount(stateRef.current, actor.id);

    if (withdrawAmount > available) {
      throw new Error('Ашиглах боломжтой үлдэгдэл хүрэлцэхгүй байна.');
    }

    dispatch({ type: 'WALLET_WITHDRAW', userId: actor.id, amount: withdrawAmount });
  };

  const payWithWallet = async paymentId => {
    const actor = getCurrentActor();
    const payment = stateRef.current.payments.find(item => item.id === paymentId);
    const product = payment ? stateRef.current.products.find(item => item.id === payment.productId) : null;

    if (!payment || !product || product.paymentId !== payment.id || payment.buyerId !== actor.id) {
      throw new Error('This payment is not available.');
    }

    const result = await payPaymentWithWallet(paymentId);
    await refreshState();
    return result;
  };

  const markPaymentPaid = paymentId => {
    const actor = getCurrentActor();
    const payment = stateRef.current.payments.find(item => item.id === paymentId);
    const product = payment ? stateRef.current.products.find(item => item.id === payment.productId) : null;

    if (!payment || !product || product.paymentId !== payment.id || payment.buyerId !== actor.id) {
      throw new Error('Энэ төлбөрийг тэмдэглэх эрх алга.');
    }

    if (payment.status !== 'awaiting') {
      throw new Error('Энэ төлбөр хүлээгдэж буй төлөвт биш байна.');
    }

    if (isPaymentPastDue(payment)) {
      throw new Error('Төлбөрийн 3 хоногийн хугацаа дууссан байна.');
    }

    dispatch({ type: 'MARK_PAYMENT_PAID', actor, paymentId });
  };

  const confirmPayment = paymentId => {
    const actor = ensureAdmin();
    const payment = stateRef.current.payments.find(item => item.id === paymentId);

    if (!payment || payment.status !== 'paid') {
      throw new Error('Баталгаажуулах төлбөр олдсонгүй.');
    }

    dispatch({ type: 'CONFIRM_PAYMENT', actor, paymentId });
  };

  const setPaymentCheckout = (paymentId, checkout) => {
    const actor = getCurrentActor();
    const payment = stateRef.current.payments.find(item => item.id === paymentId);
    const product = payment ? stateRef.current.products.find(item => item.id === payment.productId) : null;

    if (!payment || !product || product.paymentId !== payment.id || payment.buyerId !== actor.id) {
      throw new Error('Энэ төлбөрийн checkout үүсгэх эрх алга.');
    }

    if (payment.status !== 'awaiting' || isPaymentPastDue(payment)) {
      throw new Error('Энэ төлбөрийн хугацаа дууссан байна.');
    }

    dispatch({ type: 'SET_PAYMENT_CHECKOUT', paymentId, checkout });
  };

  const syncPaymentCheckout = (paymentId, checkout) => {
    const actor = getCurrentActor();
    const payment = stateRef.current.payments.find(item => item.id === paymentId);
    const product = payment ? stateRef.current.products.find(item => item.id === payment.productId) : null;

    if (!payment || !product || product.paymentId !== payment.id || (payment.buyerId !== actor.id && payment.sellerId !== actor.id && actor.role !== 'admin')) {
      throw new Error('Энэ checkout шалгах эрх алга.');
    }

    if (payment.status !== 'awaiting') {
      throw new Error('Энэ төлбөр хүлээгдэж буй төлөвт биш байна.');
    }

    dispatch({ type: 'SYNC_PAYMENT_CHECKOUT', paymentId, checkout });
  };

  const updateFeedbackStatus = (feedbackId, status) => {
    const actor = ensureAdmin();
    dispatch({ type: 'RESOLVE_FEEDBACK', actor, feedbackId, status });
  };

  const createAnnouncement = (title, message) => {
    const actor = ensureAdmin();

    if (!title.trim() || !message.trim()) {
      throw new Error('Зарлалын гарчиг болон агуулгыг бөглөнө үү.');
    }

    dispatch({
      type: 'CREATE_ANNOUNCEMENT',
      actor,
      title: title.trim(),
      message: message.trim(),
    });
  };

  const clearAuditLog = () => {
    ensureAdmin();
    dispatch({ type: 'CLEAR_AUDITS' });
  };

  const toggleWatchlist = productId => {
    ensureSignedIn();
    const userId = stateRef.current.session.currentUserId;
    dispatch({ type: 'TOGGLE_WATCHLIST', userId, productId });
  };

  const getWatchlistForUser = userId => {
    const user = state.users.find(u => u.id === userId);
    const savedIds = user?.savedProductIds || [];
    return state.products.filter(p => savedIds.includes(p.id));
  };

  const isInWatchlist = productId => {
    const userId = state.session.currentUserId;
    if (!userId) return false;
    const user = state.users.find(u => u.id === userId);
    return (user?.savedProductIds || []).includes(productId);
  };

  const setAutoBid = (productId, maxAmount) => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(p => p.id === productId);
    ensureActiveUser(actor);
    if (!product || product.status !== 'approved') {
      throw new Error('Энэ барааны автомат санал тавих боломжгүй.');
    }
    if (product.ownerId === actor.id) {
      throw new Error('Өөрийн барааны автомат санал тавих боломжгүй.');
    }
    if (Number(maxAmount) <= Number(product.currentPrice)) {
      throw new Error('Автомат саналын дээд дүн одоогийн үнээс өндөр байх ёстой.');
    }
    dispatch({ type: 'SET_AUTO_BID', userId: actor.id, productId, maxAmount: Number(maxAmount) });
  };

  const removeAutoBid = productId => {
    const actor = getCurrentActor();
    dispatch({ type: 'REMOVE_AUTO_BID', userId: actor.id, productId });
  };

  const askQuestion = (productId, question) => {
    const actor = getCurrentActor();
    ensureActiveUser(actor);
    if (!question.trim()) throw new Error('Асуулт бичнэ үү.');
    dispatch({ type: 'ASK_QUESTION', userId: actor.id, productId, question: question.trim() });
  };

  const answerQuestion = (questionId, answer) => {
    const actor = getCurrentActor();
    const question = stateRef.current.questions?.find(q => q.id === questionId);
    if (!question) throw new Error('Асуулт олдсонгүй.');
    const product = stateRef.current.products.find(p => p.id === question.productId);
    if (!product || product.ownerId !== actor.id) {
      throw new Error('Зөвхөн барааны эзэн хариулж болно.');
    }
    if (!answer.trim()) throw new Error('Хариулт бичнэ үү.');
    dispatch({ type: 'ANSWER_QUESTION', questionId, answer: answer.trim() });
  };

  const rateSeller = (productId, rating, comment) => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(p => p.id === productId);
    ensureActiveUser(actor);
    if (!product) throw new Error('Бараа олдсонгүй.');
    if (product.ownerId === actor.id) throw new Error('Өөрийгөө үнэлэх боломжгүй.');
    if (product.winnerId !== actor.id) throw new Error('Зөвхөн ялагч хэрэглэгч үнэлгээ өгч болно.');
    const completedPayment = stateRef.current.payments.find(payment =>
      payment.productId === productId && payment.buyerId === actor.id && payment.status === 'confirmed'
    );
    if (!completedPayment || product.status !== 'sold') {
      throw new Error('Төлбөр баталгаажсаны дараа худалдагчид үнэлгээ өгнө үү.');
    }
    if (rating < 1 || rating > 5) throw new Error('Үнэлгээ 1-5 хооронд байх ёстой.');
    dispatch({ type: 'RATE_SELLER', raterId: actor.id, sellerId: product.ownerId, productId, rating, comment });
  };

  const setPriceAlert = (productId, targetPrice) => {
    const actor = getCurrentActor();
    dispatch({ type: 'SET_PRICE_ALERT', userId: actor.id, productId, targetPrice: Number(targetPrice) });
  };

  const removePriceAlert = productId => {
    const actor = getCurrentActor();
    dispatch({ type: 'REMOVE_PRICE_ALERT', userId: actor.id, productId });
  };

  const buyNow = productId => {
    const actor = getCurrentActor();
    const product = stateRef.current.products.find(p => p.id === productId);
    ensureActiveUser(actor);
    if (!product || !product.buyNowPrice) throw new Error('Шууд авах үнэ тохируулагдаагүй байна.');
    if (product.status !== 'approved') throw new Error('Энэ бараанд шууд авах боломжгүй.');
    if (product.ownerId === actor.id) throw new Error('Өөрийн барааг авах боломжгүй.');
    dispatch({ type: 'BUY_NOW', productId, buyerId: actor.id });
  };

  const incrementViewCount = productId => {
    dispatch({ type: 'INCREMENT_VIEW_COUNT', productId });
  };

  const getQuestionsForProduct = productId =>
    (state.questions || [])
      .filter(q => q.productId === productId)
      .sort((a, b) => b.createdAt - a.createdAt);

  const getRatingsForSeller = sellerId =>
    (state.sellerRatings || []).filter(r => r.sellerId === sellerId);

  const getAutoBidForUser = (userId, productId) =>
    (state.autoBids || []).find(ab => ab.userId === userId && ab.productId === productId) || null;

  const getPriceAlertsForUser = userId =>
    (state.priceAlerts || []).filter(a => a.userId === userId);

  const hasPriceAlert = (userId, productId) =>
    (state.priceAlerts || []).some(a => a.userId === userId && a.productId === productId);

  const markNotificationsRead = () => {
    const actor = getCurrentActor();
    dispatch({ type: 'MARK_NOTIFICATIONS_READ', userId: actor.id });
  };

  const markNotificationRead = notificationId => {
    dispatch({ type: 'MARK_NOTIFICATION_READ', notificationId });
  };

  const markNotificationUnread = notificationId => {
    dispatch({ type: 'MARK_NOTIFICATION_UNREAD', notificationId });
  };

  const deleteNotification = notificationId => {
    dispatch({ type: 'DELETE_NOTIFICATION', notificationId });
  };

  const getUserById = userId => state.users.find(user => user.id === userId) || null;
  const getProductById = productId => state.products.find(product => product.id === productId) || null;

  const getBidsForProduct = productId =>
    state.bids
      .filter(bid => bid.productId === productId)
      .sort((left, right) => right.amount - left.amount || right.createdAt - left.createdAt);

  const getNotificationsForUser = userId =>
    state.notifications
      .filter(notification => notification.userId === userId)
      .sort((left, right) => right.createdAt - left.createdAt);

  const getWalletLockedForUser = (userId, excludeProductId = null) =>
    getWalletLockedAmount(state, userId, excludeProductId);

  const getWalletAvailableForUser = (userId, excludeProductId = null) =>
    getWalletAvailableAmount(state, userId, excludeProductId);

  const getWalletTopUpsForUser = userId =>
    (state.walletTopups || [])
      .filter(item => item.userId === userId)
      .sort((left, right) => right.createdAt - left.createdAt);

  const getWalletTransactionsForUser = userId =>
    (state.walletTransactions || [])
      .filter(item => item.userId === userId)
      .sort((left, right) => right.createdAt - left.createdAt);

  const reports = {
    totalUsers: state.users.filter(user => user.role === 'user').length,
    activeUsers: state.users.filter(user => user.role === 'user' && user.status === 'active').length,
    pendingProducts: state.products.filter(product => product.status === 'pending').length,
    activeAuctions: state.products.filter(product => product.status === 'approved').length,
    endedAwaitingWinner: state.products.filter(
      product => product.status === 'ended' && product.winnerId && !product.winnerConfirmed
    ).length,
    totalBids: state.bids.length,
    flaggedBids: state.bids.filter(bid => bid.reviewStatus === 'flagged').length,
    totalRevenue: state.payments
      .filter(payment => payment.status === 'confirmed')
      .reduce((sum, payment) => sum + payment.amount, 0),
  };

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 12, color: colors.textMuted }}>
          {language === 'mn' ? 'Аппын мэдээлэл ачаалж байна…' : 'Loading your account…'}
        </Text>
      </View>
    );
  }

  return (
    <AuctionContext.Provider
      value={{
        state,
        currentUser,
        isAuthenticated: Boolean(currentUser),
        isAdmin: currentUser?.role === 'admin',
        reports,
        login,
        register,
        verifyEmail,
        resendVerificationCode,
        developmentEmailCode,
        requestPasswordResetCode,
        resendPasswordResetCode,
        verifyResetCode,
        completePasswordReset,
        logout,
        refreshState,
        updateProfile,
        createProduct,
        updateProduct,
        deleteProduct,
        registerForAuction,
        placeBid,
        submitFeedback,
        setUserStatus,
        reviewProduct,
        removeProduct,
        confirmWinner,
        createWalletTopUp,
        setWalletTopUpCheckout,
        syncWalletTopUpCheckout,
        completeWalletTopUp,
        withdrawFromWallet,
        payWithWallet,
        markPaymentPaid,
        confirmPayment,
        setPaymentCheckout,
        syncPaymentCheckout,
        updateFeedbackStatus,
        createAnnouncement,
        clearAuditLog,
        markNotificationsRead,
        markNotificationRead,
        markNotificationUnread,
        deleteNotification,
        getUserById,
        getProductById,
        getBidsForProduct,
        getNotificationsForUser,
        getWalletLockedForUser,
        getWalletAvailableForUser,
        getWalletTopUpsForUser,
        getWalletTransactionsForUser,
        toggleWatchlist,
        getWatchlistForUser,
        isInWatchlist,
        setAutoBid,
        removeAutoBid,
        askQuestion,
        answerQuestion,
        rateSeller,
        setPriceAlert,
        removePriceAlert,
        buyNow,
        incrementViewCount,
        getQuestionsForProduct,
        getRatingsForSeller,
        getAutoBidForUser,
        getPriceAlertsForUser,
        hasPriceAlert,
      }}
    >
      {children}
    </AuctionContext.Provider>
  );
}

export function useAuctionApp() {
  const context = useContext(AuctionContext);

  if (!context) {
    throw new Error('useAuctionApp must be used within AuctionProvider');
  }

  return context;
}
