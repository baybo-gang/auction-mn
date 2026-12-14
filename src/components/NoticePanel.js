import React, { useEffect } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { getShadow, radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';

const TONES = {
  info: colors => ({
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    iconColor: colors.accent,
    badgeBackground: colors.surfaceRaised || colors.surface,
    badgeColor: colors.accent,
  }),
  warning: colors => ({
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    iconColor: colors.warning,
    badgeBackground: colors.surfaceRaised || colors.surface,
    badgeColor: colors.warning,
  }),
  danger: colors => ({
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    iconColor: colors.danger,
    badgeBackground: colors.surfaceRaised || colors.surface,
    badgeColor: colors.danger,
  }),
};

export default function NoticePanel({ badge, title, subtitle, items = [], tone = 'info', icon = 'shield' }) {
  const { colors } = useUi();
  const palette = TONES[tone]?.(colors) || TONES.info(colors);
  const entrance = useSharedValue(0);

  useEffect(() => {
    entrance.value = withSpring(1, { damping: 16, stiffness: 90 });
  }, [entrance]);
  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ scale: interpolate(entrance.value, [0, 1], [0.98, 1]) }],
  }));

  return (
    <Reanimated.View
      style={[
        styles.card,
        getShadow(colors),
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        entranceStyle,
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: palette.badgeBackground, borderColor: palette.borderColor }]}>
          <Feather name={icon} size={16} color={palette.iconColor} />
        </View>
        <View style={styles.copy}>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: palette.badgeBackground }]}>
              <Text style={[styles.badgeText, { color: palette.badgeColor }]}>{badge}</Text>
            </View>
          ) : null}
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}
        </View>
      </View>

      <View style={styles.itemList}>
        {items.map(item => (
          <View key={item} style={styles.itemRow}>
            <View style={[styles.dot, { backgroundColor: palette.iconColor }]} />
            <Text style={[styles.itemText, { color: colors.text }]}>{item}</Text>
          </View>
        ))}
      </View>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1.5,
    padding: spacing.s4,
    gap: spacing.s4,
  },
  header: {
    flexDirection: 'row',
    gap: spacing.s4,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: spacing.s1,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s1,
  },
  badgeText: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.body,
  },
  itemList: {
    gap: spacing.s3,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s3,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.sm,
    marginTop: spacing.s1,
  },
  itemText: {
    ...typography.body,
    flex: 1,
  },
});
