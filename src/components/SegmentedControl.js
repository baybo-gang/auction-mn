import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buttonTokens, radii, spacing } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { AppButton } from './ui';

function Segment({ item, selected, onPress, colors }) {
  const backgroundColor = selected ? colors.primary : colors.surfaceAlt;
  const foregroundColor = selected ? colors.onPrimary : colors.textMuted;

  return (
    <AppButton
      variant="ghost"
      size="sm"
      style={styles.segmentButton}
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected }}
      onPress={onPress}
    >
      <View style={[styles.segment, { backgroundColor }]}>
        <Text numberOfLines={1} style={[styles.label, { color: foregroundColor }]}>
          {item.label}
        </Text>
        {typeof item.count === 'number' ? (
          <Text style={[styles.count, { color: foregroundColor }]}>{item.count}</Text>
        ) : null}
      </View>
    </AppButton>
  );
}

export default function SegmentedControl({ items, value, onChange }) {
  const { colors } = useUi();

  return (
    <View style={[styles.control, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
      {items.map(item => (
        <Segment
          key={item.key}
          item={item}
          selected={item.key === value}
          onPress={() => onChange(item.key)}
          colors={colors}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    width: '100%',
    minHeight: buttonTokens.sizes.md.height,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    padding: spacing.s1,
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  segmentButton: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 0,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s1,
    borderRadius: buttonTokens.radius,
    paddingHorizontal: spacing.s1,
  },
  label: {
    fontSize: buttonTokens.sizes.sm.fontSize,
    fontWeight: buttonTokens.sizes.sm.fontWeight,
    flexShrink: 1,
  },
  count: {
    fontSize: buttonTokens.sizes.sm.fontSize,
    fontWeight: buttonTokens.sizes.sm.fontWeight,
  },
});
