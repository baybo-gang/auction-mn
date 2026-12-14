import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Reanimated, { Easing, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { buttonTokens, typography } from '../../constants/theme';
import { useUi } from '../../context/UiContext';
import { colorWithAlpha, getListRowColors } from './buttonPolicy.cjs';

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export default function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  variant = 'default',
  disabled = false,
  showChevron = true,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
  style,
}) {
  const { colors } = useUi();
  const pressProgress = useSharedValue(0);
  const disabledProgress = useSharedValue(disabled ? 1 : 0);
  const rowColors = getListRowColors(colors, variant);

  useEffect(() => {
    disabledProgress.value = withTiming(disabled ? 1 : 0, {
      duration: buttonTokens.animation.disabledMs,
      easing: Easing.out(Easing.cubic),
    });
  }, [disabled, disabledProgress]);

  const rowStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pressProgress.value, [0, 1], [colors.surface, colors.surfaceAlt]),
    opacity: interpolate(disabledProgress.value, [0, 1], [1, buttonTokens.disabledOpacity]),
  }));

  const animateBackground = value => {
    pressProgress.value = withTiming(value, {
      duration: buttonTokens.animation.rowMs,
      easing: Easing.out(Easing.cubic),
    });
  };

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole || (onPress ? 'button' : 'text')}
      accessibilityLabel={accessibilityLabel || [title, subtitle].filter(Boolean).join(', ')}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled || !onPress}
      android_ripple={{ color: colorWithAlpha(colors.primary, 0.08) }}
      onPressIn={() => animateBackground(1)}
      onPressOut={() => animateBackground(0)}
      style={[
        style,
        styles.row,
        rowStyle,
      ]}
    >
      {icon ? (
        <View
          style={[
            styles.iconTile,
            { backgroundColor: variant === 'destructive' ? colors.dangerSoft : colors.primarySoft },
          ]}
        >
          {typeof icon === 'string' ? (
            <Feather name={icon} size={20} color={rowColors.icon} />
          ) : icon}
        </View>
      ) : null}
      <View style={styles.copy}>
        <Text numberOfLines={1} style={[typography.body, styles.title, { color: rowColors.title }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[typography.caption, styles.subtitle, { color: rowColors.subtitle }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing !== undefined && trailing !== null ? (
        typeof trailing === 'string' || typeof trailing === 'number' ? (
          <Text numberOfLines={1} style={[typography.body, styles.trailing, { color: rowColors.trailing }]}>
            {trailing}
          </Text>
        ) : trailing
      ) : showChevron ? (
        <Feather name="chevron-right" size={20} color={rowColors.trailing} />
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: buttonTokens.listRow.height,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  iconTile: {
    width: buttonTokens.listRow.iconSize,
    height: buttonTokens.listRow.iconSize,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontSize: buttonTokens.listRow.titleFontSize,
    fontWeight: '500',
  },
  subtitle: {
    fontSize: buttonTokens.listRow.subtitleFontSize,
  },
  trailing: {
    fontSize: buttonTokens.sizes.md.fontSize,
    fontWeight: buttonTokens.sizes.md.fontWeight,
  },
});
