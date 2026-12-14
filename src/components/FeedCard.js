import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { PRODUCT_STATUS_LABELS, getCategoryOption, getLocalizedStatusLabel } from '../constants/options';
import { getShadow, radii, sizes, spacing, typography } from '../constants/theme';
import { useAuctionApp } from '../context/AuctionContext';
import { useUi } from '../context/UiContext';
import { getProductCoverImage } from '../utils/productImages';
import { formatCompactCountdown, formatCompactCurrency, getCountdownUrgency } from '../utils/format';
import { AppButton, IconButton, PressableSurface } from './ui';

export default function FeedCard({ item, ownerName, ownerId, onPress, now }) {
  const { colors, language } = useUi();
  const { currentUser, isInWatchlist, toggleWatchlist, getBidsForProduct } = useAuctionApp();
  const category = getCategoryOption(item.category, language);
  const coverImage = getProductCoverImage(item);
  const urgency = item.status === 'approved' ? getCountdownUrgency(item.endAt, now) : 'normal';
  const urgencyColor = urgency === 'critical' ? colors.danger : urgency === 'warning' ? colors.warning : colors.textMuted;
  const bidCount = getBidsForProduct(item.id).length;
  const saved = isInWatchlist(item.id);
  const isOwner = currentUser?.id === item.ownerId;
  const statusLabel = getLocalizedStatusLabel(PRODUCT_STATUS_LABELS, item.status, language);

  const initials = (ownerName || '?').slice(0, 2).toUpperCase();

  return (
    <View style={[styles.card, getShadow(colors), { backgroundColor: colors.surface, borderColor: colors.stroke }]}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
          <Text style={[styles.avatarText, { color: colors.primary }]}>{initials}</Text>
        </View>
        <View style={styles.headerMeta}>
          <Text style={[styles.ownerName, { color: colors.text }]}>{ownerName || '—'}</Text>
          <Text style={[styles.categoryText, { color: colors.textMuted }]}>{category.labelText}</Text>
        </View>
        <IconButton
          variant={saved ? 'secondary' : 'outline'}
          accessibilityLabel={language === 'mn' ? (saved ? 'Хадгалснаас хасах' : 'Хадгалах') : (saved ? 'Remove from saved items' : 'Save item')}
          onPress={() => currentUser && !isOwner && toggleWatchlist(item.id)}
          disabled={!currentUser || isOwner}
          icon="heart"
          style={styles.saveButton}
        />
      </View>

      <PressableSurface style={styles.imageWrap} onPress={onPress} accessibilityLabel={item.title}>
        {coverImage ? (
          <Image source={{ uri: coverImage }} style={styles.heroImage} resizeMode="cover" />
        ) : (
          <View style={[styles.heroPlaceholder, { backgroundColor: `${category.tint}18` }]}>
            <View style={[styles.placeholderIcon, { backgroundColor: `${category.tint}30` }]}>
              <Feather name={category.icon} size={40} color={category.tint} />
            </View>
            <Text style={[styles.placeholderText, { color: category.tint }]}>{category.labelText}</Text>
          </View>
        )}

        <View style={[styles.categoryOverlay, { backgroundColor: colors.surfaceRaised || colors.surface, borderColor: colors.stroke }]}>
          <Feather name={category.icon} size={12} color={category.tint} />
          <Text style={[styles.categoryOverlayText, { color: colors.text }]}>{category.labelText}</Text>
        </View>

        {bidCount > 0 ? (
          <View style={[styles.bidOverlay, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
            <Feather name="trending-up" size={11} color={colors.primary} />
            <Text style={[styles.bidOverlayText, { color: colors.primary }]}>{bidCount}</Text>
          </View>
        ) : null}
      </PressableSurface>

      <PressableSurface style={styles.body} onPress={onPress} accessibilityLabel={item.title}>
        <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        <Text numberOfLines={2} style={[styles.description, { color: colors.textMuted }]}>{item.description}</Text>

        <View style={styles.metricsRow}>
          <View style={[styles.metricCard, { backgroundColor: colors.surfaceAlt }]}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {language === 'mn' ? 'Одоогийн үнэ' : 'Current bid'}
            </Text>
            <Text style={[styles.price, { color: colors.primary }]}>{formatCompactCurrency(item.currentPrice)}</Text>
          </View>
          <View
            style={[
              styles.metricCard,
              {
                backgroundColor: urgency === 'critical' ? colors.dangerSoft : urgency === 'warning' ? colors.warningSoft : colors.surfaceAlt,
              },
            ]}
          >
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {item.status === 'approved' ? (language === 'mn' ? 'Үлдсэн' : 'Time left') : (language === 'mn' ? 'Төлөв' : 'Status')}
            </Text>
            <View style={styles.timeRow}>
              <Feather name={item.status === 'approved' ? 'clock' : 'activity'} size={11} color={item.status === 'approved' ? urgencyColor : colors.textMuted} />
              <Text style={[styles.timeText, { color: item.status === 'approved' ? urgencyColor : colors.textMuted }]}>
                {item.status === 'approved' ? formatCompactCountdown(item.endAt, now) : statusLabel}
              </Text>
            </View>
          </View>
        </View>
      </PressableSurface>

      <View style={[styles.footer, { borderTopColor: colors.stroke }]}>
        <View style={[styles.statusPill, { backgroundColor: colors.surfaceAlt }]}>
          <View style={[styles.statusDot, { backgroundColor: item.status === 'approved' ? colors.success : colors.textMuted }]} />
          <Text style={[styles.statusText, { color: item.status === 'approved' ? colors.success : colors.textMuted }]}>
            {statusLabel}
          </Text>
        </View>
        <AppButton
          label={language === 'mn' ? 'Үнэ санал' : 'Bid now'}
          icon="arrow-up-right"
          variant="secondary"
          size="sm"
          onPress={onPress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s4,
    paddingBottom: spacing.s3,
    gap: spacing.s3,
  },
  avatar: {
    width: sizes.avatarSmall,
    height: sizes.avatarSmall,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    flexShrink: 0,
  },
  avatarText: {
    ...typography.caption,
    fontWeight: '700',
  },
  headerMeta: {
    flex: 1,
    gap: spacing.s1,
  },
  ownerName: {
    ...typography.bodyStrong,
  },
  categoryText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  saveButton: {
    marginRight: -spacing.s2,
  },
  imageWrap: {
    position: 'relative',
    height: 280,
  },
  heroImage: {
    width: '100%',
    height: 280,
  },
  heroPlaceholder: {
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4,
  },
  placeholderIcon: {
    width: 84,
    height: 84,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    ...typography.bodyStrong,
  },
  categoryOverlay: {
    position: 'absolute',
    bottom: spacing.s4,
    left: spacing.s4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  categoryOverlayText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  bidOverlay: {
    position: 'absolute',
    top: spacing.s4,
    right: spacing.s4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  bidOverlayText: {
    ...typography.caption,
  },
  body: {
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s4,
    paddingBottom: spacing.s4,
    gap: spacing.s4,
  },
  title: {
    ...typography.heading,
  },
  description: {
    ...typography.body,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: spacing.s3,
  },
  metricCard: {
    flex: 1,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s1,
  },
  metricLabel: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  price: {
    ...typography.title,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  timeText: {
    ...typography.caption,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingHorizontal: spacing.s4,
    paddingVertical: spacing.s4,
    gap: spacing.s3,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radii.sm,
  },
  statusText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
});
