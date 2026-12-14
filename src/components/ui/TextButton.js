import React from 'react';
import AppButton from './AppButton';

export default function TextButton({
  label,
  onPress,
  accessibilityLabel,
  disabled = false,
  size = 'sm',
  ...props
}) {
  return (
    <AppButton
      {...props}
      variant="ghost"
      size={size}
      label={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel || label}
    />
  );
}
