const test = require('node:test');
const assert = require('node:assert/strict');
const {
  assertAccessibilityLabel,
  createButtonPressHandler,
  getButtonAccessibilityProps,
  getButtonVariantStyle,
  getListRowColors,
  getPressScaleOutput,
} = require('./buttonPolicy.cjs');

const colors = {
  primary: '#1D4ED8',
  onPrimary: '#FFFFFF',
  primarySoft: '#DBEAFE',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  stroke: '#E5E7EB',
  text: '#111827',
  textMuted: '#6B7280',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  white: '#FFFFFF',
};

test('button variants resolve to the shared semantic colors', () => {
  assert.equal(getButtonVariantStyle(colors, 'primary').backgroundColor, colors.primary);
  assert.equal(getButtonVariantStyle(colors, 'primary').color, colors.onPrimary);
  assert.equal(getButtonVariantStyle(colors, 'secondary').backgroundColor, '#e8edfb');
  assert.equal(getButtonVariantStyle(colors, 'outline').borderWidth, 1);
  assert.equal(getButtonVariantStyle(colors, 'ghost').backgroundColor, 'transparent');
  assert.equal(getButtonVariantStyle(colors, 'danger').backgroundColor, colors.danger);
  assert.equal(getButtonVariantStyle(colors, 'dangerOutline').borderColor, colors.danger);
});

test('disabled and loading buttons do not call their action', () => {
  let calls = 0;
  const disabledPress = createButtonPressHandler({ disabled: true, onPress: () => calls++ });
  const loadingPress = createButtonPressHandler({ loading: true, onPress: () => calls++ });

  disabledPress();
  loadingPress();
  loadingPress();
  assert.equal(calls, 0);
});

test('button accessibility exposes a stable role, label, and busy state', () => {
  assert.deepEqual(
    getButtonAccessibilityProps({ label: 'Хадгалах', loading: true }),
    {
      accessibilityRole: 'button',
      accessibilityLabel: 'Хадгалах',
      accessibilityState: { disabled: true, busy: true },
    },
  );
  assert.throws(() => assertAccessibilityLabel('', 'IconButton'), /requires a non-empty accessibilityLabel/);
  assert.doesNotThrow(() => assertAccessibilityLabel('Буцах', 'IconButton'));
});

test('destructive list rows use danger colors and reduced motion removes scale', () => {
  const rowColors = getListRowColors(colors, 'destructive');
  assert.equal(rowColors.title, colors.danger);
  assert.equal(rowColors.icon, colors.danger);
  assert.deepEqual(getPressScaleOutput(true), [1, 1]);
  assert.deepEqual(getPressScaleOutput(false), [1, 0.97]);
});
