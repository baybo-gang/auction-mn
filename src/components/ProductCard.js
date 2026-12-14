import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { PRODUCT_STATUS_LABELS, getCategoryOption, getLocalizedStatusLabel } from '../constants/options';
import { getShadow, radii, spacing, typography } from '../constants/theme';
import { useAuctionApp } from '../context/AuctionContext';
import { useUi } from '../context/UiContext';
import { getProductCoverImage } from '../utils/productImages';
import { formatCompactCountdown, formatCompactCurrency, formatCountdown, formatCurrency, getCountdownUrgency } from '../utils/format';
import { IconButton, PressableSurface } from './ui';
import StatusBadge from './StatusBadge';

export default function ProductCard({ item, ownerName, onPress, now, footer, compact = false, style }) {
  const { colors, language, t } = useUi();
  const { currentUser, isInWatchlist, toggleWatchlist, getBidsForProduct } = useAuctionApp();
  const category = getCategoryOption(item.category, language);
  const coverImage = getProductCoverImage(item);
  const urgency = item.status === 'approved' ? getCountdownUrgency(item.endAt, now) : 'normal';
  const urgencyColor = urgency === 'critical' ? colors.danger : urgency === 'warning' ? colors.warning : colors.textMuted;
  const bidCount = getBidsForProduct(item.id).length;
  const saved = isInWatchlist(item.id);
  const isOwner = currentUser?.id === item.ownerId;
  const statusLabel = getLocalizedStatusLabel(PRODUCT_STATUS_LABELS, item.status, language);
  const timeLabel =
    item.status === 'approved'
      ? compact
        ? formatCompactCountdown(item.endAt, now)
        : formatCountdown(item.endAt, now)
      : item.status === 'scheduled' && item.startAt
        ? compact
          ? formatCompactCountdown(item.startAt, now)
          : formatCountdown(item.startAt, now)
      : statusLabel;
  const priceLabel = compact ? formatCompactCurrency(item.currentPrice) : formatCurrency(item.currentPrice);

  return (
    <PressableSurface
      style={[styles.card, compact && styles.cardCompact, getShadow(colors), { backgroundColor: colors.surface, borderColor: colors.stroke }, style]}
      onPress={onPress}
      accessibilityLabel={item.title}
    >
      <View style={[styles.illustration, compact && styles.illustrationCompact, { backgroundColor: `${category.tint}16`, borderBottomColor: colors.stroke }]}>
        {coverImage ? (
          <Image source={{ uri: coverImage }} style={compact ? styles.coverImageCompact : styles.coverImage} resizeMode="cover" />
        ) : (
          <View style={[styles.placeholderImage, compact && styles.placeholderImageCompact, { backgroundColor: `${category.tint}16` }]}>
            <View style={[styles.iconBubble, compact && styles.iconBubbleCompact, { backgroundColor: `${category.tint}22`, borderColor: `${category.tint}55` }]}>
              <Feather name={category.icon} size={compact ? 20 : 24} color={category.tint} />
            </View>
            <Text style={[styles.placeholderText, compact && styles.placeholderTextCompact, { color: category.tint }]}>
              {category.labelText}
            </Text>
          </View>
        )}

        <View style={styles.overlayTopRow}>
          <View style={[styles.categoryChip, { backgroundColor: colors.surfaceRaised || colors.surface, borderColor: colors.stroke }]}>
            <Feather name={category.icon} size={12} color={category.tint} />
            <Text style={[styles.categoryChipText, { color: colors.text }]}>{category.labelText}</Text>
          </View>
          {currentUser && !isOwner ? (
            <IconButton
              variant={saved ? 'secondary' : 'outline'}
              icon="heart"
              accessibilityLabel={language === 'mn' ? (saved ? 'Хадгалснаас хасах' : 'Хадгалах') : (saved ? 'Remove from saved items' : 'Save item')}
              onPress={e => { e.stopPropagation?.(); toggleWatchlist(item.id); }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={styles.heartBtn}
            />
          ) : null}
        </View>

        <View style={styles.overlayBottomRow}>
          <StatusBadge label={statusLabel} status={item.status} />
          {bidCount > 0 ? (
            <View style={[styles.bidBadge, { backgroundColor: colors.surfaceRaised || colors.surface, borderColor: colors.stroke }]}>
              <Feather name="trending-up" size={10} color={colors.primary} />
              <Text style={[styles.bidBadgeText, { color: colors.text }]}>{bidCount}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={[styles.body, compact && styles.bodyCompact]}>
        <View style={[styles.headings, compact && styles.headingsCompact]}>
          <Text numberOfLines={compact ? 2 : undefined} style={[compact ? styles.titleCompact : styles.title, { color: colors.text }]}>
            {item.title}
          </Text>
          {ownerName ? (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              {t('common.owner')}: {ownerName}
            </Text>
          ) : null}
        </View>

        {!compact ? (
          <Text numberOfLines={2} style={[styles.description, { color: colors.textMuted }]}>
            {item.description}
          </Text>
        ) : null}

        {compact ? (
          <View style={styles.compactMeta}>
            <Text numberOfLines={1} style={[styles.compactPrice, { color: colors.primary }]}>
              {priceLabel}
            </Text>
            <View style={[styles.compactTime, item.status === 'approved' && urgency !== 'normal' && styles.compactTimeUrgent, item.status === 'approved' && urgency !== 'normal' && { backgroundColor: urgency === 'critical' ? colors.dangerSoft : colors.warningSoft }]}>
              <Feather name={item.status === 'approved' || item.status === 'scheduled' ? 'clock' : 'activity'} size={11} color={item.status === 'approved' ? urgencyColor : colors.textMuted} />
              <Text numberOfLines={1} style={[styles.compactTimeText, { color: item.status === 'approved' ? urgencyColor : colors.textMuted }]}>
                {timeLabel}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{t('common.currentPrice')}</Text>
              <Text style={[styles.metricValue, { color: colors.primary }]}>{priceLabel}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                {item.status === 'approved'
                  ? t('common.timeLeft')
                  : item.status === 'scheduled'
                    ? (language === 'mn' ? 'Эхлэх хүртэл' : 'Starts in')
                    : t('common.status')}
              </Text>
              <View style={[styles.urgencyRow, item.status === 'approved' && urgency !== 'normal' && styles.urgencyPill, item.status === 'approved' && urgency !== 'normal' && { backgroundColor: urgency === 'critical' ? colors.dangerSoft : colors.warningSoft }]}>
                <Feather name={item.status === 'approved' || item.status === 'scheduled' ? 'clock' : 'activity'} size={13} color={item.status === 'approved' ? (urgency === 'normal' ? colors.text : urgencyColor) : colors.text} />
                <Text style={[styles.metricValue, { color: item.status === 'approved' ? (urgency === 'normal' ? colors.text : urgencyColor) : colors.text }]}>
                  {timeLabel}
                </Text>
              </View>
            </View>
          </View>
        )}

        {footer ? <View>{footer}</View> : null}
      </View>
    </PressableSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardCompact: {
    borderRadius: radii.lg,
  },
  illustration: {
    height: 210,
    position: 'relative',
    borderBottomWidth: 1,
  },
  illustrationCompact: {
    height: 138,
  },
  coverImage: {
    width: '100%',
    height: 210,
    transform: [{ scale: 1.06 }],
  },
  coverImageCompact: {
    width: '100%',
    height: 138,
    transform: [{ scale: 1.06 }],
  },
  placeholderImage: {
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s4,
    paddingHorizontal: spacing.s4,
  },
  placeholderImageCompact: {
    height: 138,
    gap: spacing.s3,
    paddingHorizontal: spacing.s4,
  },
  iconBubble: {
    width: 58,
    height: 58,
    borderRadius: radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubbleCompact: {
    width: 44,
    height: 44,
    borderRadius: radii.xl,
  },
  placeholderText: {
    ...typography.bodyStrong,
    textAlign: 'center',
  },
  placeholderTextCompact: {
    ...typography.caption,
  },
  overlayTopRow: {
    position: 'absolute',
    left: spacing.s4,
    right: spacing.s4,
    top: spacing.s4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overlayBottomRow: {
    position: 'absolute',
    bottom: spacing.s4,
    left: spacing.s4,
    right: spacing.s4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
  },
  categoryChipText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  heartBtn: { marginRight: -spacing.s2 },
  bidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.s2,
    paddingVertical: spacing.s1,
  },
  bidBadgeText: {
    ...typography.caption,
  },
  body: {
    padding: spacing.s4,
    gap: spacing.s4,
  },
  bodyCompact: {
    padding: spacing.s4,
    gap: spacing.s3,
    minHeight: 100,
  },
  headings: {
    gap: spacing.s2,
  },
  headingsCompact: {
    minHeight: typography.title.lineHeight * 2,
  },
  title: {
    ...typography.heading,
  },
  titleCompact: {
    ...typography.title,
  },
  caption: {
    ...typography.caption,
  },
  description: {
    ...typography.body,
  },
  metrics: {
    flexDirection: 'row',
    gap: spacing.s4,
    flexWrap: 'wrap',
  },
  metric: {
    flex: 1,
    minWidth: 120,
    gap: spacing.s1,
  },
  metricLabel: {
    ...typography.caption,
  },
  metricValue: {
    ...typography.bodyStrong,
  },
  compactMeta: {
    gap: spacing.s1,
  },
  compactPrice: {
    ...typography.bodyStrong,
  },
  compactTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  compactTimeUrgent: {
    alignSelf: 'flex-start',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.s1,
    paddingVertical: spacing.s1,
  },
  compactTimeText: {
    ...typography.caption,
  },
  urgencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  urgencyPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.s2,
    paddingVertical: spacing.s1,
  },
});
