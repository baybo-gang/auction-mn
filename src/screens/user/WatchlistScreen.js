import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import AppShell from '../../components/AppShell';
import ProductCard from '../../components/ProductCard';
import SectionCard from '../../components/SectionCard';
import { AppButton, ListRow } from '../../components/ui';
import SegmentedControl from '../../components/SegmentedControl';
import { radii, spacing, typography } from '../../constants/theme';
import { useAuctionApp } from '../../context/AuctionContext';
import { useUi } from '../../context/UiContext';
import useNow from '../../hooks/useNow';
import { navigateToLogin } from '../../utils/authPrompt';

export default function WatchlistScreen({ navigation }) {
  const { colors, language } = useUi();
  const { currentUser, getWatchlistForUser, getUserById } = useAuctionApp();
  const [tab, setTab] = useState('all');
  const now = useNow();

  const copy = language === 'mn'
    ? {
        title: 'Мэдээ мэдээлэл',
        signInTitle: 'Хадгалсан бараагаа харахын тулд нэвтэр',
        signInBody: 'Таалагдсан бараан дээр зүрх дарж энэ хэсэгт цуглуулна.',
        login: 'Нэвтрэх',
        empty: 'Энэ хэсэгт хадгалсан бараа алга.',
        all: 'Бүгд',
        live: 'Идэвхтэй',
        ended: 'Дууссан',
        info: 'Мэдээлэл',
        legal: 'Хууль, ёс зүй',
        guide: 'Хэрхэн оролцох',
        noticeTitle: 'Хадгалсан бараагийн мэдэгдэл',
        noticeBody: 'Хадгалсан бараан дуусах болон үнэ өөрчлөгдөх үед мэдэгдэл хүлээн авна уу.',
        noticeAction: 'Нууц хамгалтын хэрхэн оролцох',
      }
    : {
        title: 'Saved',
        signInTitle: 'Sign in to view your saved items',
        signInBody: 'Tap the heart on any item to collect it here.',
        login: 'Sign in',
        empty: 'No saved items in this section.',
        all: 'All',
        live: 'Active',
        ended: 'Ended',
        info: 'Info',
        legal: 'Rules & ethics',
        guide: 'How to join',
        noticeTitle: 'Saved item alerts',
        noticeBody: 'Get notified when a saved item is ending or its price changes.',
        noticeAction: 'How to join buyer protection',
      };

  const openProfileStack = (screen, params = {}) => {
    let rootNavigation = navigation;

    while (rootNavigation?.getParent?.()) {
      rootNavigation = rootNavigation.getParent();
    }

    rootNavigation?.navigate?.('MainTabs', {
      screen: 'ProfileTab',
      params: {
        screen,
        params,
      },
    });
  };

  if (!currentUser) {
    return (
      <AppShell title={copy.title} showBack hideTopBar>
        <SectionCard tone="primary">
          <View style={styles.emptyState}>
            <View style={[styles.emptyIconWrap, { backgroundColor: colors.surfaceRaised || colors.surface }]}>
              <Feather name="bookmark" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{copy.signInTitle}</Text>
            <Text style={[styles.emptyHint, { color: colors.textMuted }]}>{copy.signInBody}</Text>
            <AppButton
              label={copy.login}
              size="lg"
              fullWidth
              onPress={() => navigateToLogin(navigation)}
              style={styles.loginButton}
            />
          </View>
        </SectionCard>
      </AppShell>
    );
  }

  const saved = getWatchlistForUser(currentUser.id);
  const liveItems = saved.filter(product => product.status === 'approved');
  const endedItems = saved.filter(product => product.status !== 'approved');
  const tabItems = tab === 'live' ? liveItems : tab === 'ended' ? endedItems : saved;
  const tabs = [
    { key: 'all', label: copy.all, count: saved.length },
    { key: 'live', label: copy.live, count: liveItems.length },
    { key: 'ended', label: copy.ended, count: endedItems.length },
  ];
  const quickLinks = [
    { key: 'info', label: copy.info, icon: 'info', onPress: () => openProfileStack('Activity', { initialSection: 'info' }) },
    { key: 'legal', label: copy.legal, icon: 'shield', onPress: () => openProfileStack('Profile', { initialSection: 'standards' }) },
    { key: 'guide', label: copy.guide, icon: 'book-open', onPress: () => openProfileStack('Profile', { initialSection: 'guide' }) },
  ];

  return (
    <AppShell title={copy.title} showBack hideTopBar>
      <View style={[styles.noticeCard, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
        <View style={styles.noticeTop}>
          <View style={[styles.noticeIconWrap, { backgroundColor: colors.primary }]}>
            <Feather name="bell" size={18} color={colors.background} />
          </View>
          <View style={styles.noticeCopy}>
            <Text style={[styles.noticeTitle, { color: colors.primary }]}>{copy.noticeTitle}</Text>
            <Text style={[styles.noticeBody, { color: colors.textMuted }]}>{copy.noticeBody}</Text>
          </View>
        </View>

        <View style={[styles.noticeDivider, { backgroundColor: colors.primary }]} />

        <AppButton
          label={copy.noticeAction}
          icon="lock"
          variant="ghost"
          size="sm"
          fullWidth
          onPress={() => openProfileStack('Profile', { initialSection: 'guide' })}
        />
      </View>

      <View style={styles.metricsRow}>
        {tabs.map(item => (
          <View key={item.key} style={[styles.metricPill, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
            <Text style={[styles.metricPillValue, { color: colors.text }]}>{item.count}</Text>
            <Text style={[styles.metricPillLabel, { color: colors.textMuted }]}>{item.label}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.quickLinksCard, { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
        {quickLinks.map((item, index) => (
          <React.Fragment key={item.key}>
            <ListRow icon={item.icon} title={item.label} onPress={item.onPress} />
            {index < quickLinks.length - 1 ? <View style={[styles.rowDivider, { backgroundColor: colors.stroke }]} /> : null}
          </React.Fragment>
        ))}
      </View>

      <SegmentedControl items={tabs} value={tab} onChange={setTab} />

      {tabItems.length === 0 ? (
        <SectionCard>
          <View style={styles.emptyState}>
            <Feather name="bookmark" size={32} color={colors.stroke} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{copy.empty}</Text>
          </View>
        </SectionCard>
      ) : (
        <View style={styles.grid}>
          {tabItems.map(product => (
            <View key={product.id} style={styles.gridItem}>
              <ProductCard
                item={product}
                ownerName={getUserById(product.ownerId)?.name}
                now={now}
                compact
                onPress={() => navigation.navigate('ProductDetail', { productId: product.id })}
              />
            </View>
          ))}
        </View>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  noticeCard: {
    borderRadius: radii.lg,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  noticeTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s4,
    padding: spacing.s4,
  },
  noticeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  noticeCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  noticeTitle: {
    ...typography.bodyStrong,
  },
  noticeBody: {
    ...typography.body,
    lineHeight: 20,
  },
  noticeDivider: {
    height: 1,
    opacity: 0.15,
    marginHorizontal: spacing.s4,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  metricPill: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.s4,
    gap: spacing.s1,
    alignItems: 'center',
  },
  metricPillValue: {
    ...typography.heading,
  },
  metricPillLabel: {
    ...typography.caption,
  },
  quickLinksCard: { borderWidth: 1, borderRadius: radii.lg, overflow: 'hidden' },
  rowDivider: { height: 1, marginLeft: spacing.s4 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s4,
  },
  gridItem: {
    width: '47%',
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.s4,
    paddingVertical: spacing.s6,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.title,
    textAlign: 'center',
  },
  emptyHint: {
    ...typography.body,
    textAlign: 'center',
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  loginButton: { width: '100%', maxWidth: 320 },
});
