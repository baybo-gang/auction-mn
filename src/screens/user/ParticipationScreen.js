import React, { useMemo, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppButton, IconButton } from '../../components/ui';
import AppShell from '../../components/AppShell';
import ProductCard from '../../components/ProductCard';
import SectionCard from '../../components/SectionCard';
import SegmentedControl from '../../components/SegmentedControl';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import { navigateToLogin } from '../../utils/authPrompt';
import { formatCurrency } from '../../utils/format';

const RESULT_STATUSES = new Set(['ended', 'sold', 'expired', 'payment_expired']);

export default function ParticipationScreen({ navigation }) {
  const { colors, t } = useUi();
  const {
    currentUser,
    state,
    getWatchlistForUser,
    getUserById,
    refreshState,
  } = useAuctionApp();
  const [view, setView] = useState('bids');
  const [refreshing, setRefreshing] = useState(false);
  const bidsByProduct = useMemo(() => {
    const map = new Map();
    if (!currentUser) return map;
    state.bids
      .filter(bid => bid.userId === currentUser.id)
      .forEach(bid => {
        const existing = map.get(bid.productId) || [];
        existing.push(bid);
        map.set(bid.productId, existing);
      });
    return map;
  }, [currentUser, state.bids]);

  const productsById = useMemo(() => new Map(state.products.map(product => [product.id, product])), [state.products]);
  const bidProducts = [...bidsByProduct.keys()]
    .map(id => productsById.get(id))
    .filter(Boolean)
    .sort((a, b) => {
      const bidsA = bidsByProduct.get(a.id) || [];
      const bidsB = bidsByProduct.get(b.id) || [];
      return Number(bidsB[bidsB.length - 1]?.createdAt || 0) - Number(bidsA[bidsA.length - 1]?.createdAt || 0);
    });
  const savedProducts = currentUser ? getWatchlistForUser(currentUser.id) : [];
  const results = [...bidsByProduct.keys()]
    .map(id => productsById.get(id))
    .filter(product => product && RESULT_STATUSES.has(product.status))
    .sort((a, b) => Number(b.endAt || 0) - Number(a.endAt || 0));
  const resultCount = results.length;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshState();
    } catch (error) {
      Alert.alert(t('navigation.refreshFailed'), error?.message || t('navigation.refreshFailedBody'));
    } finally {
      setRefreshing(false);
    }
  };

  const tabItems = [
    { key: 'bids', label: t('participation.myBids'), count: bidProducts.length },
    { key: 'saved', label: t('participation.saved'), count: savedProducts.length },
    { key: 'results', label: t('participation.results'), count: resultCount },
  ];

  const currentItems = view === 'bids' ? bidProducts : view === 'saved' ? savedProducts : results;
  const emptyCopy = view === 'bids'
    ? t('participation.noBids')
    : view === 'saved'
      ? t('participation.noSaved')
      : t('participation.noResults');

  return (
    <AppShell
      title={t('participation.title')}
      hideTopBar
      right={(
        <IconButton
          icon="bell"
          accessibilityLabel={t('common.notifications')}
          onPress={() => navigation.navigate('Notifications')}
        >
        </IconButton>
      )}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
    >
      <SegmentedControl items={tabItems} value={view} onChange={setView} />

      {!currentUser ? (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name="user" size={40} color={colors.textMuted} />
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('participation.signInPrompt')}</Text>
            <AppButton
              variant="primary"
              size="lg"
              label={t('auth.goToLogin')}
              onPress={() => navigateToLogin(navigation)}
            />
          </View>
        </SectionCard>
      ) : currentItems.length === 0 ? (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name={view === 'saved' ? 'heart' : view === 'results' ? 'award' : 'trending-up'} size={40} color={colors.textMuted} />
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{emptyCopy}</Text>
            <AppButton
              variant="primary"
              size="lg"
              label={t('participation.browse')}
              onPress={() => navigation.getParent()?.navigate('HomeTab')}
            />
          </View>
        </SectionCard>
      ) : (
        <View style={styles.list}>
          {currentItems.map(product => {
            const ownBids = bidsByProduct.get(product.id) || [];
            const latestBid = ownBids.reduce((highest, bid) => Math.max(highest, Number(bid.amount || 0)), 0);
            const isWinner = product.winnerId === currentUser.id;
            return (
              <View key={product.id} style={styles.item}>
                <ProductCard
                  item={product}
                  ownerName={getUserById(product.ownerId)?.name}
                  onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
                />
                {view === 'bids' ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {t('participation.yourBid')}: {formatCurrency(latestBid)}
                  </Text>
                ) : view === 'results' ? (
                  <View style={[styles.resultBadge, { backgroundColor: isWinner ? colors.successSoft : colors.surfaceAlt }]}>
                    <Text style={[typography.caption, { color: isWinner ? colors.success : colors.textMuted }]}>
                      {isWinner
                        ? t('participation.won')
                        : product.winnerId
                          ? t('participation.lost')
                          : t('participation.noWinner')}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.s3 },
  item: { gap: spacing.s2 },
  emptyState: { minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: spacing.s3 },
  resultBadge: { alignSelf: 'flex-start', borderRadius: radii.pill, paddingVertical: spacing.s1, paddingHorizontal: spacing.s3 },
});
