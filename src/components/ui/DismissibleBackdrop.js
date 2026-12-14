import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { buttonTokens } from '../../constants/theme';
import { useUi } from '../../context/UiContext';
import useReducedMotion from './useReducedMotion';

export default function DismissibleBackdrop({
  children,
  onPress,
  accessibilityLabel,
  style,
}) {
  const { colors } = useUi();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(1, { duration: buttonTokens.animation.backdropMs });
  }, [opacity, reduceMotion]);
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(opacity.value, [0, 1], [0, 0.45]),
  }));

  return (
    <View style={[styles.container, style]}>
      <Reanimated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.shadow }, backdropStyle]}
      />
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={StyleSheet.absoluteFillObject}
          onPress={onPress}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
});
