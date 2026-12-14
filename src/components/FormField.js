import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { radii, sizes, spacing, typography } from '../constants/theme';
import { useUi } from '../context/UiContext';
import { IconButton } from './ui';

function addCommas(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  secureTextEntry,
  numeric,
  helperText,
  errorText,
  success,
  rightIcon,
  onRightIconPress,
  rightIconAccessibilityLabel,
  inputRef,
  autoCapitalize = 'sentences',
  autoCorrect,
  onSubmitEditing,
  returnKeyType = 'done',
  onBlur,
  onFocus,
  textContentType,
  autoComplete,
  maxLength,
  editable,
  style,
  inputWrapStyle,
}) {
  const { colors } = useUi();
  const [focused, setFocused] = useState(false);
  const focusAnim = useSharedValue(0);

  useEffect(() => {
    focusAnim.value = withSpring(focused ? 1 : 0, { damping: 16, stiffness: 120 });
  }, [focusAnim, focused]);
  const focusStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(focusAnim.value, [0, 1], [1, 1.01]) }],
  }));

  const displayValue = numeric ? addCommas(value) : value;

  const handleChangeText = text => {
    if (numeric) {
      onChangeText(text.replace(/[^0-9]/g, ''));
    } else {
      onChangeText(text);
    }
  };

  const displayPlaceholder = numeric && placeholder ? addCommas(placeholder) : placeholder;

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text> : null}
      <Reanimated.View
        style={[
          styles.inputWrap,
          multiline && styles.textarea,
          inputWrapStyle,
          {
            borderColor: errorText ? colors.danger : success ? colors.success : focused ? colors.primary : colors.stroke,
            backgroundColor: focused ? colors.surfaceRaised || colors.surface : colors.surfaceAlt,
          },
          focusStyle,
        ]}
      >
        <TextInput
          ref={inputRef}
          value={displayValue}
          onChangeText={handleChangeText}
          placeholder={displayPlaceholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={numeric ? 'numeric' : keyboardType}
          multiline={multiline}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
          textContentType={textContentType}
          autoComplete={autoComplete}
          maxLength={maxLength}
          editable={editable}
          selectionColor={colors.primary}
          onFocus={event => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.textareaInput, { color: colors.text }]}
        />
        {rightIcon ? (
          <IconButton
            icon={rightIcon}
            accessibilityLabel={rightIconAccessibilityLabel || label || 'Toggle visibility'}
            onPress={onRightIconPress}
            style={styles.rightIcon}
          />
        ) : null}
      </Reanimated.View>
      {errorText || helperText ? (
        <View style={styles.helperRow}>
          <Feather
            name={errorText ? 'alert-circle' : success ? 'check-circle' : 'info'}
            size={12}
            color={errorText ? colors.danger : success ? colors.success : colors.textMuted}
          />
          <Text style={[styles.helperText, { color: errorText ? colors.danger : success ? colors.success : colors.textMuted }]}>
            {errorText || helperText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.s3,
  },
  label: {
    ...typography.caption,
  },
  inputWrap: {
    minHeight: sizes.inputHeight,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    paddingHorizontal: spacing.s4,
    paddingVertical: spacing.s2,
    ...typography.body,
  },
  textarea: {
    minHeight: 132,
    alignItems: 'flex-start',
  },
  textareaInput: {
    minHeight: 132,
    textAlignVertical: 'top',
  },
  rightIcon: {
    width: 44,
    minHeight: sizes.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s1,
    marginTop: -spacing.s2,
  },
  helperText: {
    ...typography.caption,
    flex: 1,
  },
});
