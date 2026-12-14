import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { buttonTokens, typography } from '../../constants/theme';
import { useUi } from '../../context/UiContext';
import {
  colorWithAlpha,
  createButtonPressHandler,
  getButtonAccessibilityProps,
  getPressScaleOutput,
  getButtonVariantStyle,
  isInteractionDisabled,
} from './buttonPolicy.cjs';
import useReducedMotion from './useReducedMotion';

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

function sendHaptic(kind) {
  const task = kind === 'error'
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  task.catch(error => console.warn('Haptic feedback failed.', error));
}

export default function AppButton({
  variant = 'primary',
  size = 'md',
  label,
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  onPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  children,
  iconOnly = false,
  style,
  onPressIn,
  onPressOut,
  onLongPress,
  hitSlop,
  testID,
  onError,
}) {
  const { colors } = useUi();
  const reduceMotion = useReducedMotion();
  const pressProgress = useSharedValue(0);
  const disabledProgress = useSharedValue(disabled ? 1 : 0);
  const loadingProgress = useSharedValue(loading ? 1 : 0);
  const interactionDisabled = isInteractionDisabled({ disabled, loading });
  const accessibilityProps = getButtonAccessibilityProps({ label, accessibilityLabel, disabled, loading });
  const sizeToken = buttonTokens.sizes[size];
  if (!sizeToken) throw new Error(`Unknown button size: ${size}`);
  const variantStyle = getButtonVariantStyle(colors, variant);

  useEffect(() => {
    disabledProgress.value = withTiming(disabled ? 1 : 0, {
      duration: buttonTokens.animation.disabledMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [disabled, disabledProgress]);

  useEffect(() => {
    loadingProgress.value = withTiming(loading ? 1 : 0, {
      duration: 120,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [loading, loadingProgress]);

  useEffect(() => {
    if (reduceMotion) {
      pressProgress.value = 0;
    }
  }, [pressProgress, reduceMotion]);

  const pressScaleOutput = getPressScaleOutput(reduceMotion);
  const buttonMotionStyle = useAnimatedStyle(() => ({
    opacity:
      interpolate(pressProgress.value, [0, 1], [1, 0.9]) *
      interpolate(disabledProgress.value, [0, 1], [1, buttonTokens.disabledOpacity]),
    transform: [{ scale: interpolate(pressProgress.value, [0, 1], pressScaleOutput) }],
  }));
  const textMotionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(loadingProgress.value, [0, 1], [1, 0]),
  }));
  const spinnerMotionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(loadingProgress.value, [0, 1], [0, 1]),
  }));

  const handlePressIn = event => {
    onPressIn?.(event);
    if (interactionDisabled) return;
    if (['primary', 'secondary', 'danger'].includes(variant)) sendHaptic('impact');
    if (!reduceMotion) {
      pressProgress.value = withTiming(1, {
        duration: buttonTokens.animation.pressInMs,
        easing: Easing.out(Easing.cubic),
      });
    }
  };

  const handlePressOut = event => {
    onPressOut?.(event);
    if (!reduceMotion) {
      pressProgress.value = withSpring(0, { damping: 20, stiffness: 180, overshootClamping: true });
    }
  };

  const handlePress = createButtonPressHandler({ disabled, loading, onPress });
  const guardedPress = event => {
    const result = handlePress(event);
    if (result && typeof result.then === 'function') {
      return result.catch(error => {
        sendHaptic('error');
        onError?.(error);
        console.error('Button action failed.', error);
        throw error;
      });
    }
    return result;
  };

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole={accessibilityRole || accessibilityProps.accessibilityRole}
      accessibilityLabel={accessibilityProps.accessibilityLabel}
      accessibilityState={{ ...accessibilityState, ...accessibilityProps.accessibilityState }}
      disabled={interactionDisabled}
      hitSlop={hitSlop || (size === 'sm' ? { top: 4, bottom: 4 } : undefined)}
      android_ripple={{ color: colorWithAlpha(colors.primary, 0.08), borderless: iconOnly }}
      onPress={guardedPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLongPress={onLongPress}
      style={[
        style,
        styles.button,
        {
          height: iconOnly ? buttonTokens.iconButton.size : sizeToken.height,
          minHeight: iconOnly ? buttonTokens.iconButton.size : sizeToken.height,
          borderRadius: iconOnly ? buttonTokens.iconButton.radius : buttonTokens.radius,
          paddingHorizontal: iconOnly ? 0 : buttonTokens.horizontalPadding,
          backgroundColor: variantStyle.backgroundColor,
          borderColor: variantStyle.borderColor,
          borderWidth: variantStyle.borderWidth,
          alignSelf: fullWidth ? 'stretch' : undefined,
          width: iconOnly ? buttonTokens.iconButton.size : fullWidth ? '100%' : undefined,
        },
        iconOnly && styles.iconOnly,
        buttonMotionStyle,
      ]}
    >
      {children ? (
        <Reanimated.View style={[styles.customContent, textMotionStyle]}>
          {children}
        </Reanimated.View>
      ) : (
        <Reanimated.View style={[styles.content, textMotionStyle]}>
          {icon ? (
            <Feather
              name={icon}
              size={iconOnly ? buttonTokens.iconButton.iconSize : buttonTokens.iconSize}
              color={variantStyle.color}
            />
          ) : null}
          {!iconOnly && label ? (
            <Text
              numberOfLines={1}
              style={[
                typography.body,
                styles.label,
                {
                  color: variantStyle.color,
                  fontSize: sizeToken.fontSize,
                  fontWeight: sizeToken.fontWeight,
                },
              ]}
            >
              {label}
            </Text>
          ) : null}
        </Reanimated.View>
      )}
      {loading ? (
        <Reanimated.View pointerEvents="none" style={[styles.spinner, spinnerMotionStyle]}>
          <ActivityIndicator size="small" color={variantStyle.color} />
        </Reanimated.View>
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconOnly: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: buttonTokens.iconGap,
  },
  customContent: {
    flex: 1,
    width: '100%',
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
  spinner: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
