import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { PressableSurface } from './ui';

export default function SectionSelector({
  items,
  value,
  onChange,
  compact = false,
  stacked = false,
  interactive = true,
  renderExpandedContent,
}) {
  const { colors } = useUi();

  return (
    <View style={styles.grid}>
      {items.map(item => {
        const active = item.key === value;
        const label =
          typeof item.label === 'string'
            ? item.label
            : item.label?.mn || item.label?.en || item.key;
        const caption =
          typeof item.caption === 'string'
            ? item.caption
            : item.caption?.mn || item.caption?.en || '';

        return (
          <React.Fragment key={item.key}>
            <PressableSurface
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected: active }}
              style={[
                styles.card,
                compact && styles.cardCompact,
                stacked && styles.cardStacked,
                {
                  backgroundColor: active ? colors.primarySoft : colors.surface,
                  borderColor: active ? colors.primary : colors.stroke,
                },
              ]}
              onPress={interactive ? () => onChange(active ? null : item.key) : undefined}
              disabled={!interactive}
            >
              {compact ? (
                <View style={styles.compactRow}>
                  <View style={[styles.activeRail, { backgroundColor: active ? colors.primary : 'transparent' }]} />
                  <View
                    style={[
                      styles.iconWrap,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceAlt,
                      },
                    ]}
                  >
                    <Feather name={item.icon || 'grid'} size={16} color={active ? colors.background : colors.textMuted} />
                  </View>
                  <View style={styles.compactCopy}>
                    <Text numberOfLines={2} style={[styles.label, styles.labelCompact, { color: colors.text }]}>
                      {label}
                    </Text>
                    {caption ? (
                      <Text numberOfLines={1} style={[styles.caption, { color: colors.textMuted }]}>
                        {caption}
                      </Text>
                    ) : null}
                  </View>
                  {typeof item.count === 'number' ? (
                    <View
                      style={[
                        styles.badge,
                        styles.badgeCompact,
                        {
                          backgroundColor: active ? colors.surfaceRaised || colors.surface : colors.surfaceAlt,
                        },
                      ]}
                    >
                      <Text style={[styles.badgeText, { color: active ? colors.primary : colors.text }]}>
                        {item.count}
                      </Text>
                    </View>
                  ) : null}
                  <Feather name={active ? 'chevron-up' : 'chevron-down'} size={18} color={active ? colors.primary : colors.textFaint} />
                </View>
              ) : (
                <>
                  <View style={styles.head}>
                    <View
                      style={[
                        styles.iconWrap,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceAlt,
                        },
                      ]}
                    >
                      <Feather name={item.icon || 'grid'} size={16} color={active ? colors.background : colors.textMuted} />
                    </View>
                    {typeof item.count === 'number' ? (
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: active ? colors.surfaceRaised || colors.surface : colors.surfaceAlt,
                          },
                        ]}
                      >
                        <Text style={[styles.badgeText, { color: active ? colors.primary : colors.text }]}>
                          {item.count}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
                  {caption ? (
                    <Text style={[styles.caption, { color: colors.textMuted }]}>
                      {caption}
                    </Text>
                  ) : null}
                </>
              )}
            </PressableSurface>

            {active && renderExpandedContent ? <View style={styles.expanded}>{renderExpandedContent(item)}</View> : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'column',
    gap: spacing.s3,
  },
  card: {
    flexGrow: 1,
    minWidth: 136,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    padding: spacing.s4,
    gap: spacing.s3,
  },
  cardCompact: {
    width: '100%',
    minWidth: '100%',
    flexGrow: 0,
    minHeight: 62,
    paddingVertical: spacing.s4,
    paddingHorizontal: spacing.s4,
  },
  cardStacked: {
    width: '100%',
    minWidth: '100%',
    flexGrow: 0,
  },
  expanded: {
    width: '100%',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  activeRail: {
    width: 4,
    height: 34,
    borderRadius: radii.sm,
    marginRight: spacing.s1,
  },
  compactCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    minWidth: 30,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
    alignItems: 'center',
  },
  badgeCompact: {
    minWidth: 34,
    paddingHorizontal: spacing.s3,
  },
  badgeText: {
    ...typography.caption,
  },
  label: {
    ...typography.bodyStrong,
  },
  labelCompact: {
    lineHeight: 18,
  },
  caption: {
    ...typography.caption,
  },
});
