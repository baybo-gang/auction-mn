import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { getShadow, radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { TextButton } from './ui';

export default function SectionCard({ title, subtitle, actionLabel, onActionPress, children, tone = 'default' }) {
  const { colors } = useUi();
  const entrance = useSharedValue(0);

  useEffect(() => {
    entrance.value = withTiming(1, { duration: 260 });
  }, [entrance]);
  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: interpolate(entrance.value, [0, 1], [10, 0]) }],
  }));
  const toneMap = {
    default: {
      backgroundColor: colors.surface,
      borderColor: colors.stroke,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.primary,
    },
    primary: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primary,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.primary,
    },
    accent: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.accent,
    },
    warning: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warning,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.warning,
    },
    danger: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.danger,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.danger,
    },
    success: {
      backgroundColor: colors.successSoft,
      borderColor: colors.success,
      titleColor: colors.text,
      subtitleColor: colors.textMuted,
      accentColor: colors.success,
    },
  };
  const toneStyle = toneMap[tone] || toneMap.default;

  return (
    <Reanimated.View
      style={[
        styles.card,
        getShadow(colors),
        {
          backgroundColor: toneStyle.backgroundColor,
          borderColor: toneStyle.borderColor,
        },
        entranceStyle,
      ]}
    >
      <View style={[styles.rail, { backgroundColor: toneStyle.accentColor }]} />
      {(title || subtitle || actionLabel) && (
        <View style={styles.header}>
          <View style={styles.headings}>
            {title ? <Text style={[styles.title, { color: toneStyle.titleColor }]}>{title}</Text> : null}
            {subtitle ? <Text style={[styles.subtitle, { color: toneStyle.subtitleColor }]}>{subtitle}</Text> : null}
          </View>
          {actionLabel ? (
            <TextButton label={actionLabel} size="sm" onPress={onActionPress} />
          ) : null}
        </View>
      )}
      <View style={styles.body}>{children}</View>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s4,
    paddingBottom: spacing.s4,
    gap: spacing.s4,
    overflow: 'hidden',
  },
  rail: {
    width: 44,
    height: 4,
    borderRadius: radii.pill,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.s4,
  },
  headings: {
    flex: 1,
    gap: spacing.s2,
  },
  title: {
    ...typography.heading,
  },
  subtitle: {
    ...typography.body,
  },
  body: {
    gap: spacing.s4,
  },
});
