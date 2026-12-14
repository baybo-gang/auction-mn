const variants = {
  primary: colors => ({
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderWidth: 0,
    color: colors.onPrimary,
  }),
  secondary: colors => ({
    backgroundColor: mixColors(colors.primary, colors.surface, 0.1),
    borderColor: colors.primarySoft,
    borderWidth: 0,
    color: colors.primary,
  }),
  outline: colors => ({
    backgroundColor: colors.surface,
    borderColor: colors.stroke,
    borderWidth: 1,
    color: colors.primary,
  }),
  ghost: colors => ({
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    color: colors.primary,
  }),
  danger: colors => ({
    backgroundColor: colors.danger,
    borderColor: colors.danger,
    borderWidth: 0,
    color: colors.white,
  }),
  dangerOutline: colors => ({
    backgroundColor: colors.surface,
    borderColor: colors.danger,
    borderWidth: 1,
    color: colors.danger,
  }),
};

function getButtonVariantStyle(colors, variant) {
  const resolve = variants[variant];
  if (!resolve) throw new Error(`Unknown button variant: ${variant}`);
  return resolve(colors);
}

function getListRowColors(colors, variant = 'default') {
  if (variant === 'destructive') {
    return {
      icon: colors.danger,
      title: colors.danger,
      subtitle: colors.textMuted,
      trailing: colors.danger,
    };
  }
  if (variant !== 'default') throw new Error(`Unknown list row variant: ${variant}`);
  return {
    icon: colors.primary,
    title: colors.text,
    subtitle: colors.textMuted,
    trailing: colors.textMuted,
  };
}

function assertAccessibilityLabel(accessibilityLabel, componentName) {
  if (typeof accessibilityLabel !== 'string' || accessibilityLabel.trim().length === 0) {
    throw new Error(`${componentName} requires a non-empty accessibilityLabel.`);
  }
}

function isInteractionDisabled({ disabled = false, loading = false } = {}) {
  return Boolean(disabled || loading);
}

function getButtonAccessibilityProps({ label, accessibilityLabel, disabled = false, loading = false } = {}) {
  return {
    accessibilityRole: 'button',
    accessibilityLabel: accessibilityLabel || label,
    accessibilityState: {
      disabled: isInteractionDisabled({ disabled, loading }),
      busy: Boolean(loading),
    },
  };
}

function getPressScaleOutput(reducedMotion) {
  return reducedMotion ? [1, 1] : [1, 0.97];
}

function createButtonPressHandler({ disabled = false, loading = false, onPress }) {
  return event => {
    if (isInteractionDisabled({ disabled, loading })) return undefined;
    return onPress?.(event);
  };
}

function colorWithAlpha(color, opacity) {
  if (typeof color !== 'string' || !color.startsWith('#')) return color;
  const hex = color.slice(1);
  const normalized = hex.length === 3 ? hex.split('').map(char => char + char).join('') : hex;
  if (normalized.length !== 6) return color;
  const channels = [0, 2, 4].map(index => Number.parseInt(normalized.slice(index, index + 2), 16));
  if (channels.some(channel => Number.isNaN(channel))) return color;
  return `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${opacity})`;
}

function mixColors(foreground, background, opacity) {
  const parse = color => {
    if (typeof color !== 'string' || !color.startsWith('#')) return null;
    const hex = color.slice(1);
    const normalized = hex.length === 3 ? hex.split('').map(char => char + char).join('') : hex;
    if (normalized.length !== 6) return null;
    const values = [0, 2, 4].map(index => Number.parseInt(normalized.slice(index, index + 2), 16));
    return values.some(value => Number.isNaN(value)) ? null : values;
  };
  const foregroundChannels = parse(foreground);
  const backgroundChannels = parse(background);
  if (!foregroundChannels || !backgroundChannels) return background;
  const mixed = foregroundChannels.map((channel, index) =>
    Math.round(channel * opacity + backgroundChannels[index] * (1 - opacity))
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`;
}

module.exports = {
  assertAccessibilityLabel,
  colorWithAlpha,
  createButtonPressHandler,
  getButtonAccessibilityProps,
  getPressScaleOutput,
  getButtonVariantStyle,
  getListRowColors,
  isInteractionDisabled,
  mixColors,
};
