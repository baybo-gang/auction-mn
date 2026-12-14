import { Platform } from 'react-native';
import { brandConfig } from '../theme/brand.config';

const mapColors = colors => ({
  ...colors,
  stroke: colors.border,
  strokeStrong: colors.borderStrong,
  text: colors.textPrimary,
  textMuted: colors.textSecondary,
  iconButton: colors.surface,
  topBarButton: colors.surface,
  warning: colors.upcoming,
  white: colors.textInverse,
});

export const themes = {
  light: mapColors(brandConfig.colors.light),
  dark: mapColors(brandConfig.colors.dark),
};
export const palette = themes.light;

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32 };
export const radii = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const buttonTokens = {
  sizes: {
    lg: { height: 52, fontSize: 16, fontWeight: '500' },
    md: { height: 48, fontSize: 15, fontWeight: '500' },
    sm: { height: 36, fontSize: 13, fontWeight: '500' },
  },
  radius: 12,
  horizontalPadding: 16,
  iconSize: 20,
  iconGap: 8,
  iconButton: { size: 44, radius: 22, iconSize: 22 },
  listRow: { height: 56, iconSize: 36, titleFontSize: 15, subtitleFontSize: 13 },
  disabledOpacity: 0.4,
  animation: { pressInMs: 100, disabledMs: 150, rowMs: 120, backdropMs: 200 },
};
export const sizes = {
  headerHeight: 56,
  tabBarContent: 68,
  tabIcon: 24,
  minTouch: 44,
  buttonHeight: 48,
  inputHeight: 48,
  avatarSmall: 32,
  avatarMedium: 56,
  avatarProfile: 72,
  avatarLarge: 96,
  createButton: 56,
  tabTouchWidth: 48,
  tabIconArea: 36,
};

const uiFont = Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' });
const monoFont = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
export const typography = {
  caption: { fontFamily: uiFont, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  body: { fontFamily: uiFont, fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontFamily: uiFont, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  title: { fontFamily: uiFont, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  heading: { fontFamily: uiFont, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  display: { fontFamily: uiFont, fontSize: 24, lineHeight: 32, fontWeight: '700' },
  numeric: { fontFamily: monoFont, fontSize: 15, lineHeight: 22, fontWeight: '500' },
};

export const getShadow = colors => ({
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: spacing.s2 },
  shadowOpacity: 0.14,
  shadowRadius: spacing.s4,
  elevation: 6,
});
