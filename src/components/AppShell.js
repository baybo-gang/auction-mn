import React, { useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, sizes, spacing, typography } from '../constants/theme';
import { useAuctionApp } from '../context/AuctionContext';
import { useUi } from '../context/UiContext';
import { formatCompactCurrency } from '../utils/format';
import { AppButton, IconButton } from './ui';
import BrandLogo from './BrandLogo';
import WalletModal from './WalletModal';
import { navigateToVerifyEmail } from '../utils/authPrompt';

export default function AppShell({
  title,
  subtitle,
  children,
  left,
  showBack = false,
  right,
  topBarRight,
  scroll = true,
  contentContainerStyle,
  headerless = false,
  hideTopBar = false,
  backgroundColor,
  refreshControl,
}) {
  const { colors, t } = useUi();
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isOnNotifications = route.name === 'Notifications';
  const { currentUser, getNotificationsForUser, getWalletAvailableForUser } = useAuctionApp();
  const [walletOpen, setWalletOpen] = useState(false);

  const isUserApp = currentUser?.role === 'user';
  const notifications = isUserApp ? getNotificationsForUser(currentUser.id) : [];
  const unreadCount = notifications.filter(n => !n.read).length;
  const walletAvailable = isUserApp ? getWalletAvailableForUser(currentUser.id) : 0;
  const pageHeaderLeft = left || (showBack ? (
    <IconButton
      accessibilityLabel={t('navigation.back')}
      variant="outline"
      icon="arrow-left"
      onPress={() => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate('Profile');
        }
      }}
      style={styles.backButton}
    />
  ) : null);

  const topBar = (
    <View style={[styles.topBar, { borderBottomColor: colors.stroke }]}>
      <BrandLogo />
      <View style={styles.topBarRight}>
        {topBarRight ?? null}
        {isUserApp && currentUser?.emailVerified !== false && (
          <>
            <AppButton
              label={formatCompactCurrency(walletAvailable)}
              icon="credit-card"
              variant="secondary"
              size="sm"
              style={styles.walletChip}
              onPress={() => setWalletOpen(true)}
            />
            <View style={styles.notificationWrap}>
              <IconButton
                accessibilityLabel={isOnNotifications ? t('navigation.back') : t('notifications.title')}
                icon={isOnNotifications ? 'arrow-left' : 'bell'}
                variant="outline"
                onPress={() => isOnNotifications ? navigation.goBack() : navigation.navigate('Notifications')}
              />
              {unreadCount > 0 && !isOnNotifications ? (
                <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                  <Text style={[styles.badgeText, { color: colors.white }]}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>
    </View>
  );

  const header = !headerless && (title || subtitle || pageHeaderLeft || right) ? (
    <View style={[styles.pageHeader, pageHeaderLeft && styles.pageHeaderWithLeft]}>
      {pageHeaderLeft ? <View style={styles.pageHeaderLeft}>{pageHeaderLeft}</View> : null}
      <View style={styles.pageHeaderText}>
        {title ? (
          <Text style={[styles.pageTitle, { color: colors.text }]}>{title}</Text>
        ) : null}
        {subtitle ? (
          <Text style={[styles.pageSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  ) : null;

  const body = (
    <>
      {hideTopBar ? null : topBar}
      {isUserApp && currentUser?.emailVerified === false ? (
        <View style={[styles.verificationBanner, { backgroundColor: colors.primarySoft, borderColor: colors.stroke }]}>
          <Text style={[typography.caption, { color: colors.text, flex: 1 }]}>{t('auth.emailVerificationBanner')}</Text>
          <AppButton
            label={t('auth.verifyEmail')}
            variant="secondary"
            size="sm"
            onPress={() => navigateToVerifyEmail(navigation, currentUser.email)}
            style={styles.verifyButton}
          />
        </View>
      ) : null}
      {header}
      {children}
    </>
  );

  const contentStyle = [
    styles.content,
    {
      paddingTop: insets.top + spacing.s3,
      paddingBottom: insets.bottom + 96,
      paddingHorizontal: width >= 600 ? spacing.s5 : spacing.s4,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    contentContainerStyle,
  ];

  return (
    <SafeAreaView edges={[]} style={[styles.safe, { backgroundColor: backgroundColor || colors.background }]}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={insets.top}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={contentStyle}
          refreshControl={refreshControl}
        >
          {body}
        </ScrollView>
      ) : (
        <View style={[contentStyle, { flex: 1 }]}>
          {body}
        </View>
      )}

      {isUserApp && (
        <WalletModal visible={walletOpen} onClose={() => setWalletOpen(false)} />
      )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  keyboard: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.s4,
    gap: spacing.s4,
  },
  topBar: {
    height: sizes.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.s2,
  },
  verificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
    padding: spacing.s3,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  verifyButton: { minWidth: 96 },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s3,
  },
  walletChip: { maxWidth: 156 },
  notificationWrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.s1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    lineHeight: 11,
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.s4,
    marginBottom: spacing.s2,
  },
  pageHeaderWithLeft: {
    alignItems: 'center',
  },
  pageHeaderLeft: {
    flexShrink: 0,
  },
  backButton: { width: 44, height: 44 },
  pageHeaderText: {
    flex: 1,
    gap: spacing.s1,
  },
  pageTitle: {
    ...typography.heading,
  },
  pageSubtitle: {
    ...typography.body,
    fontWeight: '400',
  },
});
