import React from 'react';
import AppButton from './AppButton';
import { assertAccessibilityLabel } from './buttonPolicy.cjs';

export default function IconButton({ icon, onPress, variant = 'ghost', accessibilityLabel, disabled = false, ...props }) {
  assertAccessibilityLabel(accessibilityLabel, 'IconButton');
  if (!icon) throw new Error('IconButton requires an icon.');

  return (
    <AppButton
      {...props}
      variant={variant}
      size="md"
      icon={icon}
      iconOnly
      disabled={disabled}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
