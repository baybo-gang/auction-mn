import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getStatusTone } from '../constants/options';
import { radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';

export default function StatusBadge({ label, status, variant = 'pill' }) {
  const { colors } = useUi();
  const toneStyles = {
    neutral: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.stroke,
      textColor: colors.text,
      dotColor: colors.textMuted,
    },
    success: {
      backgroundColor: colors.successSoft,
      borderColor: colors.success,
      textColor: colors.success,
      dotColor: colors.success,
    },
    warning: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warning,
      textColor: colors.warning,
      dotColor: colors.warning,
    },
    danger: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.danger,
      textColor: colors.danger,
      dotColor: colors.danger,
    },
  };
  const resolvedTone =
    status === 'ended' || status === 'expired' || status === 'sold' || status === 'rejected'
      ? 'danger'
      : getStatusTone(status);
  const tone = toneStyles[resolvedTone] || toneStyles.neutral;

  if (variant === 'dot') {
    return (
      <View
        accessible
        accessibilityLabel={label}
        style={[
          styles.dotBadge,
          {
            backgroundColor: colors.surface,
            borderColor: colors.surface,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <View style={[styles.dot, { backgroundColor: tone.dotColor }]} />
      </View>
    );
  }

  return (
    <View style={[styles.badge, { backgroundColor: tone.backgroundColor, borderColor: tone.borderColor }]}>
      <View style={[styles.badgeDot, { backgroundColor: tone.dotColor }]} />
      <Text style={[styles.label, { color: tone.textColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.s3,
    paddingVertical: spacing.s2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
  },
  dotBadge: {
    width: 22,
    height: 22,
    borderRadius: radii.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radii.sm,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: radii.sm,
  },
  label: {
    ...typography.caption,
    fontSize: typography.caption.fontSize,
  },
});
