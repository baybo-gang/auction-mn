import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { radii, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';

export default function OtpCodeInput({ value, onChangeText, inputRef, accessibilityLabel, disabled = false, autoFocus = true }) {
  const { colors } = useUi();
  const [focused, setFocused] = useState(false);
  const focusIndex = Math.min(value.length, 5);

  return (
    <View style={styles.container}>
      <View style={styles.cells} pointerEvents="none">
        {Array.from({ length: 6 }, (_, index) => (
          <View
            key={index}
            style={[
              styles.cell,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: focused && focusIndex === index ? colors.primary : colors.stroke,
              },
            ]}
          >
            <Text style={[typography.heading, { color: colors.text }]}>{value[index] || ''}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={text => onChangeText(text.replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={accessibilityLabel}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoCapitalize="none"
        maxLength={6}
        caretHidden
        editable={!disabled}
        autoFocus={autoFocus}
        selectionColor="transparent"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative', width: '100%' },
  cells: { flexDirection: 'row', gap: spacing.s2 },
  cell: {
    flex: 1,
    height: 56,
    borderWidth: 1,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
    color: 'transparent',
    fontSize: 1,
  },
});
