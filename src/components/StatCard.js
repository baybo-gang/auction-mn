import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';

export default function StatCard({ label, value, tone = 'default', icon = 'bar-chart-2', compact = false }) {
  const { colors } = useUi();
  const stylesByTone = {
    default: { backgroundColor: colors.surfaceAlt, valueColor: colors.text, labelColor: colors.textMuted },
    primary: { backgroundColor: colors.primary, valueColor: colors.white, labelColor: 'rgba(255,255,255,0.78)' },
    accent: { backgroundColor: colors.accent, valueColor: colors.white, labelColor: 'rgba(255,255,255,0.78)' },
  };
  const selectedTone = stylesByTone[tone] || stylesByTone.default;
  const iconBackground = tone === 'default' ? colors.primarySoft : 'rgba(255,255,255,0.16)';
  const iconColor = tone === 'default' ? colors.primary : colors.white;

  return (
    <View style={[styles.card, compact && styles.cardCompact, { backgroundColor: selectedTone.backgroundColor }]}>
      {compact ? (
        <View style={styles.compactRow}>
          <View style={[styles.iconWrap, { backgroundColor: iconBackground }]}>
            <Feather name={icon} size={16} color={iconColor} />
          </View>
          <View style={styles.compactCopy}>
            <Text style={[styles.label, styles.labelCompact, { color: selectedTone.labelColor }]}>{label}</Text>
            <Text style={[styles.value, styles.valueCompact, { color: selectedTone.valueColor }]}>{value}</Text>
          </View>
        </View>
      ) : (
        <>
          <Text style={[styles.label, { color: selectedTone.labelColor }]}>{label}</Text>
          <Text style={[styles.value, { color: selectedTone.valueColor }]}>{value}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
    borderRadius: radii.lg,
    padding: spacing.s4,
    gap: spacing.s3,
  },
  cardCompact: {
    width: '47%',
    minWidth: 0,
    flexGrow: 0,
    padding: spacing.s4,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCopy: {
    flex: 1,
    gap: spacing.s1,
  },
  label: {
    ...typography.caption,
  },
  labelCompact: {
    textTransform: 'none',
    letterSpacing: 0,
  },
  value: {
    ...typography.display,
  },
  valueCompact: {
    ...typography.title,
  },
});
