import React from 'react';
import { StyleSheet, View } from 'react-native';
import { radii, spacing } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { AppButton } from './ui';

const OPTIONS = [
  { key: 'mn', label: 'МН' },
  { key: 'en', label: 'EN' },
];

export default function LanguageFlagSwitch() {
  const { colors, language, setLanguage } = useUi();

  return (
    <View style={[styles.row, { backgroundColor: colors.surfaceAlt, borderColor: colors.stroke }]}>
      {OPTIONS.map(option => {
        const selected = language === option.key;
        return (
          <AppButton
            key={option.key}
            label={option.label}
            variant={selected ? 'secondary' : 'ghost'}
            size="sm"
            onPress={() => setLanguage(option.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.key === 'mn' ? 'Монгол' : 'English'}
            style={styles.optionButton}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.s1,
  },
  optionButton: {
    flex: 1,
  },
});
