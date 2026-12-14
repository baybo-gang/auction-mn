import React, { useState } from 'react';
import { Alert, Linking, Modal, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import FormField from './FormField';
import { getShadow, radii, spacing, typography } from '../constants/theme';
import { useAuctionApp } from '../context/AuctionContext';
import { saveState } from '../database/db';
import { useUi } from '../context/UiContext';
import { createBylCheckout, getBylCheckout } from '../services/bylPaymentService';
import { formatCompactCurrency, formatCurrency } from '../utils/format';
import { AppButton, DismissibleBackdrop, IconButton } from './ui';

const QUICK_AMOUNTS = [50000, 100000, 250000, 500000];

export default function WalletModal({ visible, onClose }) {
  const { colors, language } = useUi();
  const {
    state,
    currentUser,
    createWalletTopUp,
    setWalletTopUpCheckout,
    syncWalletTopUpCheckout,
    completeWalletTopUp,
    withdrawFromWallet,
    getWalletAvailableForUser,
    getWalletTopUpsForUser,
    refreshState,
  } = useAuctionApp();

  const [topUpAmount, setTopUpAmount] = useState('100000');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const walletBalance = Number(currentUser?.walletBalance || 0);
  const walletAvailable = currentUser?.id ? getWalletAvailableForUser(currentUser.id) : 0;
  const walletTopUps = currentUser?.id ? getWalletTopUpsForUser(currentUser.id) : [];
  const pendingTopUp = walletTopUps.find(item => item.status !== 'complete' && item.checkoutId);

  const copy = language === 'mn'
    ? {
        title: 'Төлбөр',
        available: 'Боломжит үлдэгдэл',
        total: 'Нийт үлдэгдэл',
        deposit: 'Орлого нэмэх',
        depositHint: 'Төлбөрийн хуудсаар орлого нэмнэ',
        withdraw: 'Гаргалт',
        quick: 'Түргэн дүн',
        amount: 'Дүн',
        pay: 'Төлбөр төлөх',
        check: 'Төлөв шалгах',
        bank: 'Дансны нэр',
        bankPlaceholder: 'Жишээ: Хаан банк 1234****',
        submitWithdraw: 'Шилжүүлэх хүсэлт',
        pending: 'Нээлттэй checkout байгаа',
      }
    : {
        title: 'Payment',
        available: 'Available',
        total: 'Total balance',
        deposit: 'Add funds',
        depositHint: 'Add funds through a hosted payment page',
        withdraw: 'Withdraw',
        quick: 'Quick amounts',
        amount: 'Amount',
        pay: 'Pay',
        check: 'Check status',
        bank: 'Bank account',
        bankPlaceholder: 'Example: Khan Bank 1234****',
        submitWithdraw: 'Request transfer',
        pending: 'Open checkout in progress',
      };

  const handleDeposit = async () => {
    const amount = Math.round(Number(topUpAmount || 0));
    setFormErrors(current => ({ ...current, topUpAmount: '', deposit: '' }));

    if (amount <= 0) {
      setFormErrors(current => ({ ...current, topUpAmount: language === 'mn' ? 'Дүнг оруулна уу.' : 'Enter an amount.' }));
      return;
    }

    setBusy(true);

    try {
      if (
        pendingTopUp?.checkoutUrl &&
        pendingTopUp.checkoutStatus !== 'complete' &&
        pendingTopUp.checkoutStatus !== 'expired'
      ) {
        await Linking.openURL(pendingTopUp.checkoutUrl);
        return;
      }

      const topup = createWalletTopUp(amount);
      const saved = await saveState({ ...state, walletTopups: [topup, ...(state.walletTopups || [])] });
      if (saved?.state) await refreshState();
      const checkout = await createBylCheckout({
        paymentId: topup.id,
        productTitle: 'Auction.mn payment deposit',
        amount,
        customerEmail: currentUser?.email,
      });

      setWalletTopUpCheckout(topup.id, checkout);

      if (!checkout?.url) {
        throw new Error('Төлбөрийн үйлчилгээ боломжгүй байна.');
      }

      await Linking.openURL(checkout.url);
    } catch (error) {
      setFormErrors(current => ({ ...current, deposit: error.message }));
      return;
    } finally {
      setBusy(false);
    }
  };

  const handleCheckDeposit = async () => {
    if (!pendingTopUp?.checkoutId) return;

    setBusy(true);

    try {
      const checkout = await getBylCheckout(pendingTopUp.checkoutId);
      syncWalletTopUpCheckout(pendingTopUp.id, checkout);

      if (checkout?.status === 'complete') {
        await completeWalletTopUp(pendingTopUp.id);
        Alert.alert('Амжилттай', 'Үлдэгдэл нэмэгдлээ.');
      } else if (checkout?.status === 'expired') {
        Alert.alert('Дууссан', 'Төлбөрийн хугацаа дууссан байна.');
      } else {
        Alert.alert('Хүлээгдэж байна', 'Төлбөр хийгдээгүй байна.');
      }
    } catch (error) {
      Alert.alert('Алдаа', error.message);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = () => {
    setFormErrors(current => ({ ...current, bankAccountName: '', withdrawAmount: '', withdraw: '' }));

    if (!bankAccountName.trim()) {
      setFormErrors(current => ({
        ...current,
        bankAccountName: language === 'mn' ? 'Дансны нэрийг оруулна уу.' : 'Enter the bank account name.',
      }));
      return;
    }

    try {
      withdrawFromWallet(Number(withdrawAmount));
      setWithdrawAmount('');
      setBankAccountName('');
      Alert.alert(
        language === 'mn' ? 'Амжилттай' : 'Success',
        language === 'mn'
          ? `${bankAccountName} данс руу шилжүүлэх хүсэлт бүртгэгдлээ.`
          : `Transfer request to ${bankAccountName} was registered.`
      );
    } catch (error) {
      setFormErrors(current => ({ ...current, withdraw: error.message }));
    }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <DismissibleBackdrop
        onPress={onClose}
        accessibilityLabel={language === 'mn' ? 'Цонх хаах' : 'Close payment sheet'}
        style={styles.overlay}
      >
            <View style={[styles.sheet, getShadow(colors), { backgroundColor: colors.surface }]}>
              <View style={[styles.handle, { backgroundColor: colors.stroke }]} />

              <View style={styles.header}>
                <View>
                  <Text style={[styles.headerEyebrow, { color: colors.primary }]}>{copy.title}</Text>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {language === 'mn' ? 'Төлбөр ба үлдэгдэл' : 'Payments and balance'}
                  </Text>
                </View>
                <IconButton
                  accessibilityLabel={language === 'mn' ? 'Хаах' : 'Close'}
                  variant="outline"
                  onPress={onClose}
                  icon="x"
                  style={styles.closeButton}
                />
              </View>

              <View style={styles.balanceRow}>
                <View style={[styles.balanceBlock, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.balanceStatLabel, { color: colors.textMuted }]}>{copy.available}</Text>
                  <Text style={[styles.balanceTotal, { color: colors.primary }]}>
                    {formatCurrency(walletAvailable)}
                  </Text>
                </View>
                <View style={[styles.balanceBlock, { backgroundColor: colors.surfaceAlt }]}>
                  <Text style={[styles.balanceStatLabel, { color: colors.textMuted }]}>{copy.total}</Text>
                  <Text style={[styles.balanceTotal, { color: colors.text }]}>
                    {formatCurrency(walletBalance)}
                  </Text>
                </View>
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <View>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{copy.deposit}</Text>
                    <Text style={[styles.sectionHint, { color: colors.textMuted }]}>{copy.depositHint}</Text>
                  </View>
                  {pendingTopUp?.checkoutUrl ? (
                    <View style={[styles.pendingPill, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
                      <Text style={[styles.pendingPillText, { color: colors.accent }]}>{copy.pending}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>{copy.quick}</Text>
                <View style={styles.quickRow}>
                  {QUICK_AMOUNTS.map(a => {
                    const active = Number(topUpAmount || 0) === a;
                    return (
                      <AppButton
                        key={a}
                        label={formatCompactCurrency(a)}
                        variant={active ? 'secondary' : 'outline'}
                        size="sm"
                        onPress={() => setTopUpAmount(`${a}`)}
                        style={styles.quickChip}
                      />
                    );
                  })}
                </View>
                <FormField
                  label={copy.amount}
                  value={topUpAmount}
                  onChangeText={value => {
                    setTopUpAmount(value);
                    setFormErrors(current => ({ ...current, topUpAmount: '', deposit: '' }));
                  }}
                  placeholder="100000"
                  numeric
                  errorText={formErrors.topUpAmount || ''}
                />
                {formErrors.deposit ? (
                  <View style={styles.inlineErrorRow}>
                    <Feather name="alert-circle" size={13} color={colors.danger} />
                    <Text style={[styles.inlineErrorText, { color: colors.danger }]}>{formErrors.deposit}</Text>
                  </View>
                ) : null}
                <View style={styles.depositRow}>
                  <AppButton
                    label={copy.pay}
                    icon="external-link"
                    variant="primary"
                    size={pendingTopUp?.checkoutUrl ? 'md' : 'lg'}
                    fullWidth={!pendingTopUp?.checkoutUrl}
                    style={pendingTopUp?.checkoutUrl ? styles.equalAction : undefined}
                    onPress={handleDeposit}
                    disabled={busy}
                    loading={busy}
                  />
                  {pendingTopUp?.checkoutUrl ? (
                    <AppButton
                      label={copy.check}
                      icon="refresh-cw"
                      variant="outline"
                      size="md"
                      style={styles.equalAction}
                      onPress={handleCheckDeposit}
                      disabled={busy}
                      loading={busy}
                    />
                  ) : null}
                </View>
              </View>

              <View style={[styles.section, styles.withdrawSection, { borderTopColor: colors.stroke }]}>
                <AppButton
                  label={copy.withdraw}
                  icon={showWithdraw ? 'chevron-up' : 'chevron-down'}
                  variant={showWithdraw ? 'secondary' : 'outline'}
                  size="md"
                  fullWidth
                  accessibilityState={{ expanded: showWithdraw }}
                  onPress={() => setShowWithdraw(v => !v)}
                />

                {showWithdraw ? (
                  <>
                    <FormField
                      label={copy.bank}
                      value={bankAccountName}
                      onChangeText={value => {
                        setBankAccountName(value);
                        setFormErrors(current => ({ ...current, bankAccountName: '', withdraw: '' }));
                      }}
                      placeholder={copy.bankPlaceholder}
                      errorText={formErrors.bankAccountName || ''}
                    />
                    <FormField
                      label={copy.amount}
                      value={withdrawAmount}
                      onChangeText={value => {
                        setWithdrawAmount(value);
                        setFormErrors(current => ({ ...current, withdrawAmount: '', withdraw: '' }));
                      }}
                      placeholder="50000"
                      numeric
                      errorText={formErrors.withdrawAmount || ''}
                    />
                    {formErrors.withdraw ? (
                      <View style={styles.inlineErrorRow}>
                        <Feather name="alert-circle" size={13} color={colors.danger} />
                        <Text style={[styles.inlineErrorText, { color: colors.danger }]}>{formErrors.withdraw}</Text>
                      </View>
                    ) : null}
                    <AppButton
                      label={copy.submitWithdraw}
                      variant="secondary"
                      size="md"
                      fullWidth
                      onPress={handleWithdraw}
                    />
                  </>
                ) : null}
              </View>
            </View>
      </DismissibleBackdrop>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s3,
    paddingBottom: spacing.s6,
    gap: spacing.s4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.sm,
    alignSelf: 'center',
    marginBottom: spacing.s2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.s4,
  },
  headerEyebrow: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  headerTitle: {
    ...typography.heading,
  },
  closeButton: { width: 40, height: 40 },
  balanceRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  balanceBlock: {
    flex: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s2,
  },
  balanceTotal: {
    ...typography.title,
  },
  balanceStatLabel: {
    ...typography.caption,
  },
  section: {
    gap: spacing.s3,
  },
  sectionHead: {
    gap: spacing.s2,
  },
  sectionTitle: {
    ...typography.bodyStrong,
  },
  sectionHint: {
    ...typography.caption,
  },
  pendingPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
  },
  pendingPillText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  sectionLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  quickChip: {
    flex: 1,
  },
  equalAction: {
    flex: 1,
  },
  depositRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  withdrawSection: {
    borderTopWidth: 1,
    paddingTop: spacing.s4,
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
});
