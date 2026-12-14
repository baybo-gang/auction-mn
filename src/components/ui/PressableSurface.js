import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useUi } from '../../context/UiContext';
import { colorWithAlpha } from './buttonPolicy.cjs';
import useReducedMotion from './useReducedMotion';

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export default function PressableSurface({
  children,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  style,
  onPressIn,
  onPressOut,
  hitSlop,
}) {
  const { colors } = useUi();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [1, 0.97]) }],
    opacity: interpolate(progress.value, [0, 1], [1, 0.9]),
  }));

  const animate = (toValue, duration) => {
    if (reduceMotion) return;
    progress.value = withTiming(toValue, { duration, easing: Easing.out(Easing.cubic) });
  };

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      hitSlop={hitSlop}
      android_ripple={{ color: colorWithAlpha(colors.primary, 0.08) }}
      onPress={onPress}
      onPressIn={event => {
        onPressIn?.(event);
        animate(1, 100);
      }}
      onPressOut={event => {
        onPressOut?.(event);
        animate(0, 180);
      }}
      style={[style, styles.surface, pressStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: 'hidden',
  },
});
