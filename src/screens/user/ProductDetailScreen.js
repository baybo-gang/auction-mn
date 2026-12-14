import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Image, Linking, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import AppShell from '../../components/AppShell';
import { AppButton, IconButton, PressableSurface, TextButton } from '../../components/ui';
import FormField from '../../components/FormField';
import SectionCard from '../../components/SectionCard';
import SpecialListingPreview from '../../components/SpecialListingPreview';
import StatusBadge from '../../components/StatusBadge';
import {
  PAYMENT_STATUS_LABELS,
  PRODUCT_STATUS_LABELS,
  getCategoryOption,
  getLocalizedStatusLabel,
} from '../../constants/options';
import { buttonTokens, radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import useNow from '../../hooks/useNow';
import { createBylCheckout, getBylCheckout } from '../../services/bylPaymentService';
import { navigateToLogin, navigateToVerifyEmail } from '../../utils/authPrompt';
import { getProductImages } from '../../utils/productImages';
import { formatCountdown, formatCurrency, formatDateTime, getCountdownUrgency } from '../../utils/format';
import { isSpecialListingCategory } from '../../utils/specialListings';

export default function ProductDetailScreen({ navigation, route }) {
  const { colors, language, t } = useUi();
  const {
    currentUser,
    state,
    getBidsForProduct,
    getProductById,
    getUserById,
    registerForAuction,
    placeBid,
    reviewProduct,
    removeProduct,
    confirmWinner,
    payWithWallet,
    confirmPayment,
    setPaymentCheckout,
    syncPaymentCheckout,
    refreshState,
    getWalletAvailableForUser,
  } = useAuctionApp();
  const now = useNow();
  const product = getProductById(route.params.productId);
  const bidIncrement = Number(product?.bidIncrement || 1000);
  const minimumBidAmount = Number(product?.currentPrice || 0) + bidIncrement;
  const [bidAmount, setBidAmount] = useState('');
  const [showBidForm, setShowBidForm] = useState(false);
  const [activeImage, setActiveImage] = useState(null);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [bidActionError, setBidActionError] = useState('');

  const imageScale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const imageTranslateX = useSharedValue(0);
  const imageTranslateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const bidFormProgress = useSharedValue(0);

  const resetImageZoom = useCallback((animated = true) => {
    imageScale.value = animated ? withSpring(1) : 1;
    savedScale.value = 1;
    imageTranslateX.value = animated ? withSpring(0) : 0;
    imageTranslateY.value = animated ? withSpring(0) : 0;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  }, [imageScale, imageTranslateX, imageTranslateY, savedScale, savedTranslateX, savedTranslateY]);

  useEffect(() => {
    if (route.params?.openBid) {
      setShowBidForm(true);
      navigation.setParams({ openBid: false });
    }
  }, [navigation, route.params?.openBid]);

  useEffect(() => {
    if (!currentUser || !route.params?.autoJoin || !product?.id) return;
    navigation.setParams({ autoJoin: false });
    if (currentUser.emailVerified === false) {
      navigateToVerifyEmail(navigation, currentUser.email, { action: 'joinAuction', productId: product.id });
      return;
    }
    registerForAuction(product.id)
      .then(() => {
        setShowBidForm(true);
        setBidAmount(`${minimumBidAmount}`);
      })
      .catch(error => setBidActionError(error.message));
  }, [currentUser?.email, currentUser?.emailVerified, currentUser?.id, minimumBidAmount, navigation, product?.id, registerForAuction, route.params?.autoJoin]);

  const pinchGesture = Gesture.Pinch()
    .onUpdate(event => {
      const nextScale = Math.max(1, Math.min(5, savedScale.value * event.scale));
      imageScale.value = nextScale;

      if (nextScale <= 1.02) {
        imageTranslateX.value = 0;
        imageTranslateY.value = 0;
      }
    })
    .onEnd(() => {
      if (imageScale.value <= 1.02) {
        imageScale.value = withSpring(1);
        savedScale.value = 1;
        imageTranslateX.value = withSpring(0);
        imageTranslateY.value = withSpring(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        return;
      }

      savedScale.value = imageScale.value;
      savedTranslateX.value = imageTranslateX.value;
      savedTranslateY.value = imageTranslateY.value;
    });

  const panGesture = Gesture.Pan()
    .onUpdate(event => {
      if (imageScale.value <= 1.02) return;

      const panLimit = Math.min(420, (imageScale.value - 1) * 180);
      const nextX = savedTranslateX.value + event.translationX;
      const nextY = savedTranslateY.value + event.translationY;
      imageTranslateX.value = Math.max(-panLimit, Math.min(panLimit, nextX));
      imageTranslateY.value = Math.max(-panLimit, Math.min(panLimit, nextY));
    })
    .onEnd(() => {
      savedTranslateX.value = imageTranslateX.value;
      savedTranslateY.value = imageTranslateY.value;
    });

  const doubleTapZoomGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (imageScale.value > 1.02) {
        imageScale.value = withSpring(1);
        savedScale.value = 1;
        imageTranslateX.value = withSpring(0);
        imageTranslateY.value = withSpring(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        return;
      }

      imageScale.value = withSpring(2.35);
      savedScale.value = 2.35;
      imageTranslateX.value = withSpring(0);
      imageTranslateY.value = withSpring(0);
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
    });

  const imageViewerGesture = Gesture.Simultaneous(pinchGesture, panGesture, doubleTapZoomGesture);

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: imageTranslateX.value },
      { translateY: imageTranslateY.value },
      { scale: imageScale.value },
    ],
  }));

  const bidFormAnimStyle = useAnimatedStyle(() => ({
    opacity: bidFormProgress.value,
    transform: [
      { translateY: (1 - bidFormProgress.value) * -10 },
      { scale: 0.985 + bidFormProgress.value * 0.015 },
    ],
  }));

  useEffect(() => {
    if (product) {
      setBidAmount(`${minimumBidAmount}`);
    }
  }, [minimumBidAmount, product?.id]);

  useEffect(() => {
    const firstImage = getProductImages(product)[0] || null;
    setActiveImage(firstImage);
  }, [product]);

  useEffect(() => {
    bidFormProgress.value = withTiming(showBidForm ? 1 : 0, { duration: 220 });
  }, [bidFormProgress, showBidForm]);

  if (!product) {
    return (
      <AppShell title={t('detail.notFoundTitle')} subtitle={t('detail.notFoundSubtitle')}>
        <SectionCard>
          <Text style={[styles.muted, { color: colors.textMuted }]}>{t('detail.notFoundBody')}</Text>
        </SectionCard>
      </AppShell>
    );
  }

  const owner = getUserById(product.ownerId);
  const category = getCategoryOption(product.category, language);
  const productImages = getProductImages(product);
  const isSpecialListing = isSpecialListingCategory(product.category);
  const bids = getBidsForProduct(product.id);
  const payment = product.paymentId
    ? state.payments.find(item => item.id === product.paymentId)
    : state.payments.find(item => item.productId === product.id && item.status !== 'expired');
  const paymentDueAt = payment?.status === 'awaiting'
    ? Number(payment.dueAt || (payment.createdAt ? payment.createdAt + 3 * 24 * 60 * 60 * 1000 : 0)) || null
    : null;
  const isPaymentOverdue = Boolean(paymentDueAt && paymentDueAt <= now);
  const isOwner = currentUser?.id === product.ownerId;
  const isAdmin = currentUser?.role === 'admin';
  const canBid = !isOwner && !isAdmin && product.status === 'approved';
  const canPlaceBid = currentUser?.role === 'user' && currentUser.emailVerified !== false && !isOwner && product.status === 'approved';
  const auctionRegistration = (state.auctionRegistrations || []).find(
    item => item.productId === product.id && item.userId === currentUser?.id && ['active', 'applied'].includes(item.status)
  );
  const isRegisteredForAuction = Boolean(auctionRegistration);
  const canConfirmPayment = isAdmin && payment?.status === 'paid';
  const urgency = product.status === 'approved' ? getCountdownUrgency(product.endAt, now) : 'normal';
  const urgencyColor = urgency === 'critical' ? colors.danger : urgency === 'warning' ? colors.warning : colors.text;
  const urgencyBackground = urgency === 'critical' ? colors.dangerSoft : urgency === 'warning' ? colors.warningSoft : colors.surfaceAlt;
  const bidAmountValue = Math.round(Number(bidAmount || 0));
  const isBidReady = bidAmountValue >= minimumBidAmount;
  const depositRate = Number(currentUser?.totalUnpaid || 0) >= 1 ? 0.15 : 0.10;
  const depositAmount = auctionRegistration?.depositAmount || (isBidReady ? Math.ceil(bidAmountValue * depositRate) : Math.ceil(minimumBidAmount * depositRate));
  const registrationDepositAmount = auctionRegistration?.depositAmount || Math.ceil(minimumBidAmount * depositRate);
  const walletAvailableForPayment =
    currentUser?.id && payment ? getWalletAvailableForUser(currentUser.id, product.id) : 0;
  const pendingPaymentCheckout =
    payment?.buyerId === currentUser?.id && payment?.status === 'awaiting' && !isPaymentOverdue && payment?.checkoutId ? payment : null;
  const detailMetaLabel = product.status === 'approved'
    ? formatCountdown(product.endAt, now)
    : product.status === 'scheduled' && product.startAt
      ? formatCountdown(product.startAt, now)
    : getLocalizedStatusLabel(PRODUCT_STATUS_LABELS, product.status, language);
  const showHeroCopy = product.category !== 'numbers';

  const copy = language === 'mn'
    ? {
        pageTitle: 'Барааны дэлгэрэнгүй',
        seller: 'Эзэмшигч',
        condition: 'Төлөв',
        totalBids: 'Нийт үнийн санал',
        duration: 'Хугацаа',
        currentPrice: 'Одоогийн үнэ',
        minRaise: 'Дараагийн доод үнэ',
        increment: 'Алхам',
        bidTitle: 'Үнийн санал',
        bidPrompt: 'Санал болгох үнэ',
        bidHistory: 'Үнийн саналын түүх',
        myBidHistory: 'Миний үнийн саналууд',
        openBid: 'Үнэ санал өгөх',
        closeBid: 'Үнийн саналын хэсгийг хаах',
        sendBid: 'Үнийн санал болгох',
        loginToBid: 'Үнэ санал өгөхийн тулд нэвтэрнэ үү.',
        bidActionMeta: 'Дүнгийн 10% барьцаа хаагдана.',
        bidSuccess: 'Үнийн санал амжилттай бүртгэгдлээ.',
        ownerPanel: 'Эзэмшигчийн удирдлага',
        adminPanel: 'Админы удирдлага',
        paymentTitle: 'Ялагчийн төлбөр',
        paymentDue: 'Төлөх үлдсэн хугацаа',
        paymentExpired: 'Төлбөрийн хугацаа дууссан. Систем дараагийн саналтай хэрэглэгч рүү шилжүүлнэ.',
        fallbackAttempt: 'Санал шилжсэн дугаар',
        wallet: 'Үлдэгдлээр төлөх',
        openCheckout: 'Төлбөр төлөх',
        checkStatus: 'Төлөв шалгах',
        riskReview: 'Эрсдэл шалгах',
      }
    : {
        pageTitle: 'Item details',
        seller: 'Seller',
        condition: 'Condition',
        totalBids: 'Total bids',
        duration: 'Duration',
        currentPrice: 'Current price',
        minRaise: 'Suggested next amount',
        increment: 'Step',
        bidTitle: 'Bid section',
        bidPrompt: 'Your bid',
        bidHistory: 'Bid history',
        myBidHistory: 'My bid trail',
        openBid: 'Place bid',
        closeBid: 'Hide bid form',
        sendBid: 'Send bid',
        loginToBid: 'Sign in to place a bid on this item.',
        bidActionMeta: '10% deposit locked from wallet.',
        bidSuccess: 'Your bid was placed successfully.',
        ownerPanel: 'Owner controls',
        adminPanel: 'Admin controls',
        paymentTitle: 'Winner payment',
        paymentDue: 'Payment time left',
        paymentExpired: 'The payment window has expired. The system will offer the item to the next bidder.',
        fallbackAttempt: 'Offer attempt',
        wallet: 'Pay from balance',
        openCheckout: 'Make payment',
        checkStatus: 'Check status',
        riskReview: 'Risk review',
      };
  const detailTimeSummaryLabel = isSpecialListing
    ? (language === 'mn' ? 'Дуусах цаг' : 'Ends at')
    : product.status === 'scheduled'
      ? (language === 'mn' ? 'Эхлэх цаг' : 'Starts at')
      : copy.duration;
  const detailTimeSummaryValue = isSpecialListing
    ? (product.endAt ? formatDateTime(product.endAt) : (language === 'mn' ? 'Тодорхойгүй' : 'TBD'))
    : product.status === 'scheduled' && product.startAt
      ? formatDateTime(product.startAt)
      : `${product.durationHours} ${t('common.hours')}`;

  const runSafely = async handler => {
    try {
      await handler();
    } catch (error) {
      Alert.alert(t('detail.actionFailed'), error.message);
    }
  };

  const confirmProductRemoval = () => {
    Alert.alert(
      t('detail.removeFromSystem'),
      t('detail.removeConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => runSafely(() => removeProduct(product.id)),
        },
      ],
    );
  };

  const handleSubmitBid = () => {
    if (!isBidReady) {
      setBidActionError(t('detail.bidTooLow', { amount: formatCurrency(minimumBidAmount) }));
      return;
    }

    try {
      setBidActionError('');
      placeBid(product.id, bidAmountValue);
    } catch (error) {
      setBidActionError(error.message);
    }
  };

  const handleRegisterForAuction = async () => {
    if (!currentUser) {
      navigateToLogin(navigation, { action: 'joinAuction', productId: product.id });
      return;
    }
    if (currentUser.emailVerified === false) {
      navigateToVerifyEmail(navigation, currentUser.email, { action: 'joinAuction', productId: product.id });
      return;
    }
    try {
      setBidActionError('');
      await registerForAuction(product.id);
      setShowBidForm(true);
      setBidAmount(`${minimumBidAmount}`);
    } catch (error) {
      setBidActionError(error.message);
    }
  };

  const openImageViewer = image => {
    resetImageZoom(false);
    setActiveImage(image);
    setIsImageViewerOpen(true);
  };

  const closeImageViewer = () => {
    resetImageZoom();
    setIsImageViewerOpen(false);
  };

  const handlePayWithWallet = async () => {
    try {
      await payWithWallet(payment.id);
      Alert.alert(t('common.saved'), t('detail.walletPaymentSuccess'));
    } catch (error) {
      Alert.alert(t('detail.actionFailed'), error.message);
    }
  };

  const handleRequireLogin = () => {
    setShowBidForm(false);
    if (currentUser?.emailVerified === false) {
      navigateToVerifyEmail(navigation, currentUser.email, { action: 'placeBid', productId: product.id });
      return;
    }
    navigateToLogin(navigation, { action: 'placeBid', productId: product.id });
  };

  const handlePaymentStatusCheck = useCallback(async ({ silent = false } = {}) => {
    if (!payment?.id || !payment?.checkoutId) {
      if (!silent) {
        Alert.alert(t('detail.actionFailed'), t('detail.qpayStartFirst'));
      }
      return;
    }

    if (paymentBusy) {
      return;
    }

    setPaymentBusy(true);

    try {
      const checkout = await getBylCheckout(payment.checkoutId);

      if (checkout?.status === 'complete') {
        await refreshState();
        Alert.alert(t('common.saved'), t('detail.qpayPaidDetected'));
        return;
      }

      syncPaymentCheckout(payment.id, checkout);

      if (checkout?.status === 'expired') {
        if (!silent) {
          Alert.alert(t('detail.actionFailed'), t('detail.qpayExpired'));
        }
        return;
      }

      if (!silent) {
        Alert.alert(t('detail.qpayTitle'), t('detail.qpayStillPending'));
      }
    } catch (error) {
      if (!silent) {
        Alert.alert(t('detail.actionFailed'), error.message);
      }
    } finally {
      setPaymentBusy(false);
    }
  }, [
    payment?.checkoutId,
    payment?.id,
    paymentBusy,
    syncPaymentCheckout,
    refreshState,
    t,
  ]);

  useEffect(() => {
    if (!pendingPaymentCheckout?.checkoutId) {
      return undefined;
    }

    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        handlePaymentStatusCheck({ silent: true });
      }
    });

    return () => subscription.remove();
  }, [handlePaymentStatusCheck, pendingPaymentCheckout?.checkoutId]);

  const handleStartBylPayment = async () => {
    if (!payment?.id) {
      return;
    }

    if (isPaymentOverdue) {
      Alert.alert(t('detail.actionFailed'), copy.paymentExpired);
      return;
    }

    if (
      pendingPaymentCheckout?.checkoutUrl &&
      pendingPaymentCheckout?.checkoutStatus &&
      pendingPaymentCheckout.checkoutStatus !== 'complete' &&
      pendingPaymentCheckout.checkoutStatus !== 'expired'
    ) {
      await handleOpenPendingPaymentCheckout();
      return;
    }

    setPaymentBusy(true);

    try {
      const checkout = await createBylCheckout({
        paymentId: payment.id,
        productTitle: `Auction.mn payment ${product.id}`,
        amount: Math.round(Number(payment.amount || 0)),
        customerEmail: currentUser?.email,
      });

      setPaymentCheckout(payment.id, checkout);

      if (!checkout?.url) {
        throw new Error(t('detail.qpayUnavailable'));
      }

      await Linking.openURL(checkout.url);
    } catch (error) {
      Alert.alert(t('detail.actionFailed'), error.message);
    } finally {
      setPaymentBusy(false);
    }
  };

  const handleOpenPendingPaymentCheckout = async () => {
    if (!pendingPaymentCheckout?.checkoutUrl) {
      Alert.alert(t('detail.actionFailed'), t('detail.qpayStartFirst'));
      return;
    }

    try {
      await Linking.openURL(pendingPaymentCheckout.checkoutUrl);
    } catch (error) {
      Alert.alert(t('detail.actionFailed'), error.message);
    }
  };

  return (
    <>
      <AppShell
        title={copy.pageTitle}
        right={
          <IconButton
            icon="arrow-left"
            accessibilityLabel={language === 'mn' ? 'Буцах' : 'Back'}
            onPress={() => navigation.goBack()}
          />
        }
      >
        <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
          <View style={styles.heroActionRow}>
            <StatusBadge
              label={getLocalizedStatusLabel(PRODUCT_STATUS_LABELS, product.status, language)}
              status={product.status}
            />
          </View>

          {isSpecialListing ? (
            <SpecialListingPreview
              item={product}
              ownerPhone={owner?.phone}
              priceLabel={formatCurrency(product.currentPrice)}
              metaLabel={detailMetaLabel}
              variant="hero"
            />
          ) : activeImage ? (
            <PressableSurface onPress={() => openImageViewer(activeImage)} activeOpacity={0.92}>
              <Image source={{ uri: activeImage }} style={styles.heroImage} resizeMode="cover" />
            </PressableSurface>
          ) : (
            <View style={[styles.placeholderGallery, { backgroundColor: `${category.tint}16` }]}>
              <View style={[styles.heroIcon, { backgroundColor: `${category.tint}20` }]}>
                <Feather name={category.icon} size={28} color={category.tint} />
              </View>
              <Text style={[styles.placeholderLabel, { color: category.tint }]}>{category.labelText}</Text>
            </View>
          )}

          {productImages.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbRow}>
              {productImages.map(image => {
                const selected = image === activeImage;
                return (
                  <PressableSurface
                    key={image}
                    style={[
                      styles.thumbButton,
                      {
                        borderColor: selected ? colors.primary : colors.stroke,
                      },
                    ]}
                    onPress={() => setActiveImage(image)}
                    activeOpacity={0.88}
                  >
                    <Image source={{ uri: image }} style={styles.thumbImage} resizeMode="cover" />
                  </PressableSurface>
                );
              })}
            </ScrollView>
          ) : null}

          {showHeroCopy ? (
            <View style={styles.heroCopy}>
              <Text style={[styles.lotTitle, { color: colors.text }]}>{product.title}</Text>
              <Text style={[styles.lotDescription, { color: colors.textMuted }]}>{product.description}</Text>
            </View>
          ) : null}

          <View style={styles.factRow}>
            <View style={[styles.factPill, { backgroundColor: colors.surfaceAlt }]}>
              <Feather name="user" size={13} color={colors.textMuted} />
              <Text style={[styles.factPillText, { color: colors.text }]}>{copy.seller}: {owner?.name || t('common.ownerUnknown')}</Text>
            </View>
            <View style={[styles.factPill, { backgroundColor: colors.surfaceAlt }]}>
              <Feather name="shield" size={13} color={colors.textMuted} />
              <Text style={[styles.factPillText, { color: colors.text }]}>{copy.condition}: {product.condition}</Text>
            </View>
          </View>

          <View style={styles.metricGrid}>
            <View style={[styles.metricCard, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{t('common.currentPrice')}</Text>
              <Text style={[styles.metricValue, { color: colors.primary }]}>{formatCurrency(product.currentPrice)}</Text>
            </View>
            <View style={[styles.metricCard, { backgroundColor: urgencyBackground }]}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                {product.status === 'approved'
                  ? t('common.timeLeft')
                  : product.status === 'scheduled'
                    ? (language === 'mn' ? 'Эхлэх хүртэл' : 'Starts in')
                    : t('common.status')}
              </Text>
              <View style={styles.metricInline}>
                <Feather name={product.status === 'approved' || product.status === 'scheduled' ? 'clock' : 'activity'} size={13} color={product.status === 'approved' ? urgencyColor : colors.text} />
                <Text style={[styles.metricValue, { color: product.status === 'approved' ? urgencyColor : colors.text }]}>
                  {detailMetaLabel}
                </Text>
              </View>
            </View>
            <View style={[styles.metricCard, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{copy.totalBids}</Text>
              <Text style={[styles.metricValue, { color: colors.text }]}>{bids.length}</Text>
            </View>
            <View style={[styles.metricCard, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{detailTimeSummaryLabel}</Text>
              <Text style={[styles.metricValue, { color: colors.text }]}>{detailTimeSummaryValue}</Text>
            </View>
          </View>
        </View>

        {canBid ? (
          <SectionCard title={copy.bidTitle} tone="default">
            <View style={styles.bidSummaryGrid}>
              <View style={[styles.bidSummaryCard, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{copy.currentPrice}</Text>
                <Text style={[styles.bidSummaryValue, { color: colors.text }]}>{formatCurrency(product.currentPrice)}</Text>
              </View>
              <View
                style={[
                  styles.bidSummaryCard,
                  styles.bidSummaryAccent,
                  { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{copy.minRaise}</Text>
                <Text style={[styles.bidSummaryValue, { color: colors.primary }]}>{formatCurrency(minimumBidAmount)}</Text>
                <Text style={[styles.bidSummaryMeta, { color: colors.textMuted }]}>{copy.increment}: {formatCurrency(bidIncrement)}</Text>
              </View>
            </View>

            <AppButton
              variant={showBidForm ? 'secondary' : 'primary'}
              size="md"
              fullWidth
              label={isRegisteredForAuction
                ? (showBidForm ? copy.closeBid : copy.openBid)
                : (language === 'mn' ? 'Дуудлагад бүртгүүлэх' : 'Register for auction')}
              accessibilityLabel={isRegisteredForAuction
                ? (showBidForm ? copy.closeBid : copy.openBid)
                : (language === 'mn' ? 'Дуудлагад бүртгүүлэх' : 'Register for auction')}
              onPress={() => {
                if (!canPlaceBid) {
                  handleRequireLogin();
                  return;
                }
                if (!isRegisteredForAuction) {
                  handleRegisterForAuction();
                  return;
                }
                if (!showBidForm) {
                  setBidAmount(`${minimumBidAmount}`);
                }
                setShowBidForm(current => !current);
              }}
            >
              <View style={styles.bidToggleContent}>
                <Feather
                  name={showBidForm ? 'chevron-up' : 'plus-circle'}
                  size={buttonTokens.iconSize}
                  color={showBidForm ? colors.primary : colors.onPrimary}
                />
                <View style={styles.bidToggleCopy}>
                  <Text style={[styles.bidToggleText, { color: showBidForm ? colors.primary : colors.onPrimary }]}>
                    {isRegisteredForAuction
                      ? (showBidForm ? copy.closeBid : copy.openBid)
                      : (language === 'mn' ? 'Дуудлагад бүртгүүлэх' : 'Register for auction')}
                  </Text>
                  <Text style={[styles.bidToggleMeta, { color: showBidForm ? colors.primary : colors.onPrimary }]}>
                    {copy.minRaise}: {formatCurrency(minimumBidAmount)} · {copy.bidActionMeta}
                  </Text>
                </View>
              </View>
            </AppButton>

            {bidActionError ? (
              <View style={styles.inlineErrorRow}>
                <Feather name="alert-circle" size={13} color={colors.danger} />
                <Text style={[styles.inlineErrorText, { color: colors.danger }]}>{bidActionError}</Text>
              </View>
            ) : null}

            {showBidForm && canPlaceBid && isRegisteredForAuction ? (
              <Reanimated.View style={[styles.bidFormWrap, bidFormAnimStyle, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
                <View style={[styles.bidHintCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
                  <View style={styles.bidHintHeader}>
                    <View>
                      <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{copy.minRaise}</Text>
                      <Text style={[styles.bidHintValue, { color: colors.primary }]}>{formatCurrency(minimumBidAmount)}</Text>
                    </View>
                    <View style={[styles.bidStepPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.bidStepText, { color: colors.primary }]}>{copy.increment}: {formatCurrency(bidIncrement)}</Text>
                    </View>
                  </View>
                </View>
                <View style={[styles.bidNoteCard, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                  <View style={[styles.bidNoteIcon, { backgroundColor: colors.background }]}>
                    <Feather name="info" size={16} color={colors.primary} />
                  </View>
                  <View style={styles.bidNoteCopy}>
                    <Text style={[styles.bidNoteTitle, { color: colors.primary }]}>{t('detail.bidNoChargeTitle')}</Text>
                    <Text style={[styles.bidNoteBody, { color: colors.textMuted }]}>{t('detail.bidNoChargeBody')}</Text>
                  </View>
                </View>
                <FormField
                  label={copy.bidPrompt}
                  value={bidAmount}
                  onChangeText={value => {
                    setBidAmount(value);
                    setBidActionError('');
                  }}
                  placeholder={`${minimumBidAmount}`}
                  numeric
                />

                <AppButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  label={copy.sendBid}
                  accessibilityLabel={copy.sendBid}
                  onPress={handleSubmitBid}
                  disabled={!isBidReady}
                >
                  <View style={styles.bidButtonContent}>
                    <Feather name="dollar-sign" size={20} color={colors.onPrimary} />
                    <View style={styles.bidSubmitCopy}>
                      <Text style={[styles.bidSubmitTitle, { color: colors.onPrimary }]}>{copy.sendBid}</Text>
                      <Text style={[styles.bidSubmitMeta, { color: colors.onPrimary }]}>
                        {`${formatCurrency(bidAmountValue)} · барьцаа ${formatCurrency(depositAmount)}`}
                      </Text>
                    </View>
                  </View>
                </AppButton>

                {bids.filter(bid => bid.userId === currentUser?.id).length > 0 ? (
                  <View style={[styles.myBidsWrap, { borderTopColor: colors.stroke }]}>
                    <Text style={[styles.myBidsTitle, { color: colors.textMuted }]}>{copy.myBidHistory}</Text>
                    {bids.filter(bid => bid.userId === currentUser?.id).map(bid => (
                      <View key={bid.id} style={[styles.myBidRow, { backgroundColor: colors.surfaceAlt }]}>
                        <Text style={[styles.myBidAmount, { color: colors.primary }]}>{formatCurrency(bid.amount)}</Text>
                        <Text style={[styles.myBidDate, { color: colors.textMuted }]}>{formatDateTime(bid.createdAt)}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Reanimated.View>
            ) : null}

            {!canPlaceBid ? (
              <View style={[styles.bidGuestCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
                <Text style={[styles.bidGuestTitle, { color: colors.text }]}>{t('detail.bidGuestTitle')}</Text>
                <AppButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  icon="log-in"
                  label={t('detail.bidGuestAction')}
                  onPress={handleRequireLogin}
                />
              </View>
            ) : null}
          </SectionCard>
        ) : null}

        {isOwner ? (
          <SectionCard title={copy.ownerPanel} tone="accent">
            <Text style={[styles.metaText, { color: colors.text }]}>{copy.totalBids}: {bids.length}</Text>
            <Text style={[styles.metaText, { color: colors.text }]}>
              {t('detail.winner')}: {product.winnerId ? getUserById(product.winnerId)?.name : t('detail.noWinner')}
            </Text>
            <AppButton
              variant="outline"
              size="md"
              fullWidth
              label={t('detail.editItem')}
              onPress={() => bids.length === 0 && navigation.navigate('ListingEditor', { productId: product.id })}
              disabled={bids.length > 0}
            />
          </SectionCard>
        ) : null}

        {isAdmin ? (
          <SectionCard title={copy.adminPanel} tone="warning">
            {product.status === 'pending' ? (
              <View style={styles.adminActions}>
                <AppButton
                variant="primary"
                size="md"
                style={styles.adminActionButton}
                label={t('detail.approve')}
                onPress={() => runSafely(() => reviewProduct(product.id, 'approved'))}
                />
                <AppButton
                  variant="outline"
                  size="md"
                  style={styles.adminActionButton}
                  label={t('detail.reject')}
                  onPress={() => runSafely(() => reviewProduct(product.id, 'rejected'))}
                />
              </View>
            ) : null}

            {product.status === 'ended' && product.winnerId && !product.winnerConfirmed ? (
              <AppButton
                variant="primary"
                size="md"
                fullWidth
                label={t('detail.confirmWinner')}
                onPress={() => runSafely(() => confirmWinner(product.id))}
              />
            ) : null}

            {canConfirmPayment ? (
              <AppButton
                variant="primary"
                size="md"
                fullWidth
                label={t('detail.confirmPayment')}
                onPress={() => runSafely(() => confirmPayment(payment.id))}
              />
            ) : null}

            <AppButton
              variant="dangerOutline"
              size="md"
              fullWidth
              label={t('detail.removeFromSystem')}
              onPress={confirmProductRemoval}
            />
          </SectionCard>
        ) : null}

        {payment ? (
          <SectionCard title={copy.paymentTitle}>
            <Text style={[styles.metaText, { color: colors.textMuted }]}>
              {t('common.status')}: {getLocalizedStatusLabel(PAYMENT_STATUS_LABELS, payment.status, language)}
            </Text>
            <Text style={[styles.metaText, { color: colors.text }]}>
              {payment.status === 'awaiting' ? t('detail.payAmount') : t('common.amount')}: {formatCurrency(payment.amount)}
            </Text>
            {payment.status === 'awaiting' && paymentDueAt ? (
              <Text style={[styles.metaText, { color: isPaymentOverdue ? colors.danger : colors.textMuted }]}>
                {copy.paymentDue}: {formatCountdown(paymentDueAt, now)}
              </Text>
            ) : null}
            {Number(payment.attempt || 1) > 1 ? (
              <Text style={[styles.metaText, { color: colors.textMuted }]}>
                {copy.fallbackAttempt}: {payment.attempt}
              </Text>
            ) : null}
            {isPaymentOverdue ? (
              <Text style={[styles.metaText, { color: colors.danger }]}>{copy.paymentExpired}</Text>
            ) : null}

            {payment.status === 'awaiting' && !isPaymentOverdue && payment.buyerId === currentUser?.id ? (
              <View style={styles.paymentMethodsWrap}>
                <View style={styles.paymentMethodRow}>
                  <View style={styles.paymentMethodOption}>
                    <AppButton
                      variant={walletAvailableForPayment >= payment.amount ? 'secondary' : 'outline'}
                      size="md"
                      icon="credit-card"
                      fullWidth
                      accessibilityLabel={copy.wallet}
                      label={copy.wallet}
                      onPress={handlePayWithWallet}
                      disabled={walletAvailableForPayment < payment.amount}
                    />
                    <Text style={[styles.paymentMethodSub, { color: colors.textMuted }]}>
                      {formatCurrency(walletAvailableForPayment)}
                    </Text>
                  </View>

                  <View style={styles.paymentMethodOption}>
                    <AppButton
                      variant="outline"
                      size="md"
                      icon="external-link"
                      fullWidth
                      accessibilityLabel={copy.openCheckout}
                      label={copy.openCheckout}
                      onPress={handleStartBylPayment}
                      disabled={paymentBusy}
                    />
                    <Text style={[styles.paymentMethodSub, { color: colors.textMuted }]}>{t('detail.qpayTitle')}</Text>
                  </View>
                </View>

                {pendingPaymentCheckout ? (
                  <TextButton
                    label={copy.checkStatus}
                    icon="refresh-cw"
                    size="sm"
                    style={styles.checkStatusRow}
                    onPress={handlePaymentStatusCheck}
                    disabled={paymentBusy}
                  />
                ) : null}
              </View>
            ) : null}
          </SectionCard>
        ) : null}

        <SectionCard title={copy.bidHistory}>
          {bids.length === 0 ? (
            <Text style={[styles.muted, { color: colors.textMuted }]}>{t('detail.noBids')}</Text>
          ) : (
            <View style={styles.bidList}>
              {bids.map(bid => (
                <View key={bid.id} style={[styles.bidRow, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={styles.bidIdentity}>
                    <Text style={[styles.bidName, { color: colors.text }]}>{getUserById(bid.userId)?.name || t('common.user')}</Text>
                    <Text style={[styles.muted, { color: colors.textMuted }]}>{formatDateTime(bid.createdAt)}</Text>
                    {(isAdmin || isOwner) && bid.reviewStatus === 'flagged' ? (
                      <View style={[styles.riskPill, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
                        <Feather name="alert-triangle" size={11} color={colors.warning} />
                        <Text style={[styles.riskPillText, { color: colors.warning }]}>
                          {copy.riskReview}: {bid.riskScore || 0}/100
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.bidAmount, { color: colors.primary }]}>{formatCurrency(bid.amount)}</Text>
                </View>
              ))}
            </View>
          )}
        </SectionCard>
      </AppShell>

      <Modal visible={isImageViewerOpen} animationType="fade" transparent onRequestClose={closeImageViewer}>
        <View style={[styles.viewerOverlay, { backgroundColor: 'rgba(7, 16, 24, 0.94)' }]}>
          <View style={styles.viewerHeader}>
            <IconButton
              icon="x"
              accessibilityLabel={language === 'mn' ? 'Зураг хаах' : 'Close image'}
              onPress={closeImageViewer}
            />
          </View>

          <GestureDetector gesture={imageViewerGesture}>
            <Reanimated.View style={styles.viewerStage}>
              {activeImage ? (
                <Reanimated.Image
                  source={{ uri: activeImage }}
                  style={[styles.viewerImage, animatedImageStyle]}
                  resizeMode="contain"
                />
              ) : null}
            </Reanimated.View>
          </GestureDetector>

          {productImages.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.viewerThumbRow}>
              {productImages.map(image => {
                const selected = image === activeImage;

                return (
                  <PressableSurface
                    key={image}
                    style={[
                      styles.viewerThumbButton,
                      {
                        borderColor: selected ? colors.primary : colors.stroke,
                      },
                    ]}
                    onPress={() => {
                      resetImageZoom(false);
                      setActiveImage(image);
                    }}
                    activeOpacity={0.88}
                  >
                    <Image source={{ uri: image }} style={styles.viewerThumbImage} resizeMode="cover" />
                  </PressableSurface>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  heroActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s3,
  },
  heroImage: {
    width: '100%',
    height: 280,
    borderRadius: radii.lg,
  },
  thumbRow: {
    gap: spacing.s3,
  },
  thumbButton: {
    width: 78,
    height: 78,
    borderRadius: radii.lg,
    borderWidth: 2,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  placeholderGallery: {
    borderRadius: radii.lg,
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4,
    padding: spacing.s4,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderLabel: {
    ...typography.bodyStrong,
    textAlign: 'center',
  },
  heroCopy: {
    gap: spacing.s2,
  },
  lotTitle: {
    ...typography.display,
  },
  lotDescription: {
    ...typography.body,
  },
  factRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  factPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  factPillText: {
    ...typography.caption,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  metricCard: {
    width: '48%',
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s1,
  },
  metricLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  metricValue: {
    ...typography.bodyStrong,
  },
  metricInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  muted: {
    ...typography.body,
  },
  metaText: {
    ...typography.body,
  },
  bidSummaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s3,
  },
  bidSummaryCard: {
    flex: 1,
    minWidth: 150,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s1,
  },
  bidSummaryAccent: {
    borderWidth: 1,
  },
  bidSummaryValue: {
    ...typography.heading,
  },
  bidSummaryMeta: {
    ...typography.caption,
  },
  bidToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  bidToggleCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  bidToggleText: {
    ...typography.body,
    fontSize: buttonTokens.sizes.md.fontSize,
    fontWeight: buttonTokens.sizes.md.fontWeight,
  },
  bidToggleMeta: {
    ...typography.caption,
  },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    marginTop: -spacing.s2,
  },
  inlineErrorText: {
    ...typography.caption,
    flex: 1,
  },
  bidFormWrap: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  bidButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  bidSubmitCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  bidSubmitTitle: {
    ...typography.bodyStrong,
    fontSize: typography.body.fontSize,
  },
  bidSubmitMeta: {
    ...typography.caption,
  },
  bidHintCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
  },
  bidNoteCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s3,
  },
  bidNoteIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bidNoteCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  bidNoteTitle: {
    ...typography.bodyStrong,
  },
  bidNoteBody: {
    ...typography.caption,
    lineHeight: 18,
  },
  bidHintHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s3,
    flexWrap: 'wrap',
  },
  bidHintValue: {
    ...typography.title,
  },
  bidStepPill: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  bidStepText: {
    ...typography.caption,
  },
  adminActions: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  adminActionButton: {
    flex: 1,
  },
  bidList: {
    gap: spacing.s3,
  },
  bidRow: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.s4,
  },
  bidIdentity: {
    flex: 1,
    gap: spacing.s1,
  },
  bidName: {
    ...typography.bodyStrong,
  },
  bidAmount: {
    ...typography.bodyStrong,
  },
  riskPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  riskPillText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  paymentMethodsWrap: {
    gap: spacing.s3,
  },
  paymentMethodRow: {
    flexDirection: 'column',
    gap: spacing.s3,
  },
  paymentMethodOption: {
    alignItems: 'center',
    gap: spacing.s2,
  },
  paymentMethodSub: {
    ...typography.caption,
  },
  checkStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1,
    paddingVertical: spacing.s2,
  },
  myBidsWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.s4,
    gap: spacing.s3,
  },
  myBidsTitle: {
    ...typography.caption,
  },
  myBidRow: {
    borderRadius: radii.lg,
    padding: spacing.s4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  myBidAmount: {
    ...typography.bodyStrong,
  },
  myBidDate: {
    ...typography.caption,
  },
  viewerOverlay: {
    flex: 1,
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s6,
    paddingBottom: spacing.s5,
    gap: spacing.s4,
  },
  viewerHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.s3,
  },
  viewerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
  },
  viewerThumbRow: {
    gap: spacing.s3,
  },
  viewerThumbButton: {
    width: 74,
    height: 74,
    borderRadius: radii.lg,
    borderWidth: 2,
    overflow: 'hidden',
  },
  viewerThumbImage: {
    width: '100%',
    height: '100%',
  },
});
