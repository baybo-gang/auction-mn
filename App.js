import React, { useEffect, useRef } from 'react';
import { Alert, BackHandler, StyleSheet, Text, View } from 'react-native';
import Reanimated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { createNavigationContainerRef, NavigationContainer, StackActions, useIsFocused } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuctionProvider, useAuctionApp } from './src/context/AuctionContext';
import { UiProvider, useUi } from './src/context/UiContext';
import { canEnterAdmin, saveReturnTo, shouldResetTabToRoot } from './src/utils/navigationState.cjs';
import { navigateToVerifyEmail } from './src/utils/authPrompt';
import { AppButton } from './src/components/ui';
import { radii, sizes, spacing, typography } from './src/constants/theme';
import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import ForgotPasswordScreen from './src/screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from './src/screens/auth/ResetPasswordScreen';
import VerifyEmailScreen from './src/screens/auth/VerifyEmailScreen';
import ActivityScreen from './src/screens/user/ActivityScreen';
import ListingEditorScreen from './src/screens/user/ListingEditorScreen';
import MarketplaceScreen from './src/screens/user/MarketplaceScreen';
import MyListingsScreen from './src/screens/user/MyListingsScreen';
import NotificationsScreen from './src/screens/user/NotificationsScreen';
import ParticipationScreen from './src/screens/user/ParticipationScreen';
import ProductDetailScreen from './src/screens/user/ProductDetailScreen';
import ProfileScreen from './src/screens/user/ProfileScreen';
import WatchlistScreen from './src/screens/user/WatchlistScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const RootStack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

const linking = {
  prefixes: ['auction://', 'auctionmn://'],
  config: {
    screens: {
      MainTabs: {
        screens: {
          HomeTab: {
            screens: {
              Marketplace: '',
              ProductDetail: 'auction/:productId',
              AuctionRoom: 'room/:productId',
              AuctionResult: 'result/:productId',
              Notifications: 'notifications',
            },
          },
          ParticipationTab: {
            screens: {
              Participation: 'participation',
              ParticipationDetail: 'participation/:productId',
            },
          },
          ProfileTab: {
            screens: {
              Profile: 'profile',
              ProfileEdit: 'profile/edit',
              Wallet: 'profile/wallet',
              MyListings: 'profile/listings',
              Activity: 'activity',
              Watchlist: 'saved',
              Settings: 'profile/settings',
              Legal: 'profile/legal',
              Guide: 'profile/guide',
              Standards: 'profile/safety',
            },
          },
        },
      },
      Login: 'login',
      Register: 'register',
      VerifyEmail: 'verify-email',
      ForgotPassword: 'forgot-password',
      ResetPassword: 'reset-password',
    },
  },
};

function HomeStack() {
  return (
    <TabStackMotion>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="Marketplace" component={MarketplaceScreen} />
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="AuctionRoom" component={ProductDetailScreen} />
        <Stack.Screen name="AuctionResult" component={ProductDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    </TabStackMotion>
  );
}

function ParticipationStack() {
  return (
    <TabStackMotion>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="Participation" component={ParticipationScreen} />
        <Stack.Screen name="ParticipationDetail" component={ProductDetailScreen} />
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="AuctionRoom" component={ProductDetailScreen} />
        <Stack.Screen name="AuctionResult" component={ProductDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    </TabStackMotion>
  );
}

function ProfileStack() {
  return (
    <TabStackMotion>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="ProfileEdit" component={ProfileScreen} initialParams={{ initialSection: 'personalInfo' }} />
        <Stack.Screen name="Wallet" component={ProfileScreen} initialParams={{ initialSection: 'wallet' }} />
        <Stack.Screen name="MyListings" component={MyListingsScreen} />
        <Stack.Screen name="Activity" component={ActivityScreen} />
        <Stack.Screen name="Watchlist" component={WatchlistScreen} />
        <Stack.Screen name="Settings" component={ProfileScreen} initialParams={{ initialSection: 'settings' }} />
        <Stack.Screen name="Legal" component={ProfileScreen} initialParams={{ initialSection: 'legal' }} />
        <Stack.Screen name="Guide" component={ProfileScreen} initialParams={{ initialSection: 'guide' }} />
        <Stack.Screen name="Standards" component={ProfileScreen} initialParams={{ initialSection: 'standards' }} />
        <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    </TabStackMotion>
  );
}

function TabStackMotion({ children }) {
  const isFocused = useIsFocused();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!isFocused) return undefined;
    progress.value = 0;
    progress.value = withSpring(1, { damping: 18, stiffness: 110 });
    return () => cancelAnimation(progress);
  }, [isFocused, progress]);

  const motionStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [12, 0]) }],
  }));

  return (
    <Reanimated.View style={[{ flex: 1 }, motionStyle]}>
      {children}
    </Reanimated.View>
  );
}

function AdminStack({ navigation }) {
  const { currentUser } = useAuctionApp();
  const { t } = useUi();
  useEffect(() => {
    if (!canEnterAdmin(currentUser)) {
      Alert.alert(t('navigation.admin'), t('navigation.adminDenied'));
      navigation.goBack();
    }
  }, [currentUser, navigation, t]);

  if (!canEnterAdmin(currentUser)) return null;
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminProducts" component={MarketplaceScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
      <Stack.Screen name="Activity" component={ActivityScreen} initialParams={{ initialSection: 'audit' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
    </Stack.Navigator>
  );
}

function UserTabItem({ meta, focused, onPress, colors }) {
  const iconBackground = focused ? colors.primary : 'transparent';
  const iconColor = focused ? colors.onPrimary : colors.textMuted;
  const labelColor = focused ? colors.primary : colors.textMuted;
  return (
    <AppButton
      variant="ghost"
      size="lg"
      style={styles.tabItem}
      accessibilityRole="tab"
      accessibilityLabel={meta.label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
    >
      <View style={styles.tabContent}>
        <View style={[styles.tabIconBubble, { backgroundColor: iconBackground }]}>
          <Feather name={meta.icon} size={sizes.tabIcon} color={iconColor} />
        </View>
        <Text numberOfLines={1} style={[styles.tabLabel, { color: labelColor, fontWeight: focused ? '700' : '500' }]}>
          {meta.label}
        </Text>
      </View>
    </AppButton>
  );
}

function UserCreateTab({ label, accessibilityLabel, onPress }) {
  return (
    <AppButton
      variant="primary"
      size="md"
      icon="plus"
      label={label}
      style={styles.createTabItem}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    />
  );
}

function UserTabBar({ state, navigation }) {
  const { colors, language, t } = useUi();
  const { currentUser, refreshState } = useAuctionApp();
  const insets = useSafeAreaInsets();
  const tabs = [
    { name: 'HomeTab', icon: 'home', label: t('tabs.home') },
    { name: 'ParticipationTab', icon: 'activity', label: t('tabs.myListings') },
    { name: 'CreateTab', icon: 'plus', label: t('tabs.createShort'), accessibilityLabel: t('tabs.create'), create: true },
    { name: 'ProfileTab', icon: 'user', label: t('tabs.profile') },
  ];

  const focusedRoute = state.routes[state.index];
  const activeStack = focusedRoute?.state;
  const activeScreen = activeStack?.routes?.[activeStack.index]?.name;
  if (['AuctionRoom', 'Checkout'].includes(activeScreen)) return null;

  const openCreate = () => {
    if (!currentUser) {
      saveReturnTo({ action: 'createListing' });
      navigation.getParent()?.navigate('Login');
      return;
    }
    if (currentUser.emailVerified === false) {
      navigateToVerifyEmail(navigation, currentUser.email, { action: 'createListing' });
      return;
    }
    navigation.getParent()?.navigate('ListingEditor');
  };

  return (
    <View style={[styles.tabBar, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, spacing.s2) }]}>
      <View style={[styles.tabRowContainer, { backgroundColor: colors.surfaceRaised || colors.surface, borderColor: colors.stroke, shadowColor: colors.shadow }]}>
        <View style={styles.tabRow}>
          {tabs.map(meta => {
            const route = state.routes.find(item => item.name === meta.name);
            const focused = meta.name !== 'CreateTab' && state.index === state.routes.indexOf(route);
            const onPress = () => {
              if (meta.create) return openCreate();
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (event.defaultPrevented) return;
              if (focused && shouldResetTabToRoot({ focused, stackIndex: route.state?.index || 0 })) {
                navigation.dispatch({ ...StackActions.popToTop(), target: route.state.key });
              } else if (focused) {
                if (meta.name === 'HomeTab') {
                  refreshState().catch(error => {
                    Alert.alert(t('navigation.refreshFailed'), error?.message || t('navigation.refreshFailedBody'));
                  });
                }
              } else {
                navigation.navigate(route.name);
              }
            };

            return meta.create ? (
              <UserCreateTab
                key={meta.name}
                label={meta.label}
                accessibilityLabel={meta.accessibilityLabel}
                onPress={onPress}
              />
            ) : (
              <UserTabItem key={meta.name} meta={meta} focused={focused} onPress={onPress} colors={colors} />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function UserTabs() {
  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      tabBar={props => <UserTabBar {...props} />}
      screenOptions={{ headerShown: false, lazy: false, detachInactiveScreens: false }}
    >
      <Tab.Screen name="HomeTab" component={HomeStack} />
      <Tab.Screen name="ParticipationTab" component={ParticipationStack} />
      <Tab.Screen name="CreateTab" component={HomeStack} options={{ tabBarButton: () => null }} listeners={{ tabPress: event => event.preventDefault() }} />
      <Tab.Screen name="ProfileTab" component={ProfileStack} />
    </Tab.Navigator>
  );
}

function SuspendedScreen() {
  const { colors, t } = useUi();
  const { logout } = useAuctionApp();
  return (
    <View style={[styles.suspended, { backgroundColor: colors.background }]}>
      <Text style={[typography.heading, { color: colors.text }]}>{t('navigation.suspendedTitle')}</Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>{t('navigation.suspendedBody')}</Text>
      <AppButton
        label={t('common.logout')}
        variant="dangerOutline"
        size="md"
        onPress={logout}
        style={styles.suspendedButton}
      />
    </View>
  );
}

function RootNavigator() {
  const { currentUser } = useAuctionApp();
  const { colors, isDark, t } = useUi();
  const previousUser = useRef(currentUser);
  const suspended = currentUser?.status === 'suspended';

  useEffect(() => {
    if (previousUser.current && !currentUser) {
      navigationRef.resetRoot({ index: 0, routes: [{ name: 'MainTabs' }] });
    }
    previousUser.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigationRef.isReady()) return false;
      const root = navigationRef.getRootState();
      const rootRoute = root?.routes?.[root.index];
      if (rootRoute?.name === 'Login') {
        Alert.alert(t('navigation.exitTitle'), '', [
          { text: t('navigation.cancel'), style: 'cancel' },
          { text: t('navigation.exitConfirm'), style: 'destructive', onPress: () => BackHandler.exitApp() },
        ]);
        return true;
      }
      if (rootRoute?.name !== 'MainTabs') return false;
      const tabs = rootRoute.state;
      const activeTab = tabs?.routes?.[tabs.index];
      const activeStack = activeTab?.state;
      if (activeStack && activeStack.index > 0) return false;
      if (activeTab?.name !== 'HomeTab') {
        navigationRef.navigate('MainTabs', { screen: 'HomeTab' });
        return true;
      }
      Alert.alert(t('navigation.exitTitle'), '', [
        { text: t('navigation.cancel'), style: 'cancel' },
        { text: t('navigation.exitConfirm'), style: 'destructive', onPress: () => BackHandler.exitApp() },
      ]);
      return true;
    });
    return () => subscription.remove();
  }, [t]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.background} />
      <RootStack.Navigator key={suspended ? 'suspended' : 'normal'} initialRouteName={suspended ? 'AccountSuspended' : 'MainTabs'} screenOptions={{ headerShown: false }}>
        {suspended ? (
          <RootStack.Screen name="AccountSuspended" component={SuspendedScreen} />
        ) : (
          <>
            <RootStack.Screen name="MainTabs" component={UserTabs} />
            <RootStack.Screen name="Login" component={LoginScreen} />
            <RootStack.Screen name="Register" component={RegisterScreen} />
            <RootStack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
            <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <RootStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            <RootStack.Screen name="ListingEditor" component={ListingEditorScreen} options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <RootStack.Screen name="Admin" component={AdminStack} options={{ presentation: 'modal' }} />
          </>
        )}
      </RootStack.Navigator>
    </>
  );
}

export default function App() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = '/manifest.webmanifest';
      document.head.appendChild(manifestLink);
    }

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <UiProvider>
          <AuctionProvider>
            <NavigationContainer ref={navigationRef} linking={linking}>
              <RootNavigator />
            </NavigationContainer>
          </AuctionProvider>
        </UiProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.s4,
    paddingTop: spacing.s2,
  },
  tabRowContainer: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    height: sizes.tabBarContent + spacing.s2,
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'visible',
    elevation: 12,
    shadowOpacity: 0.16,
    shadowRadius: spacing.s5,
    shadowOffset: { width: 0, height: spacing.s2 },
    paddingHorizontal: spacing.s1,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  tabItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContent: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  createTabItem: {
    flex: 1.4,
    maxWidth: 150,
    alignSelf: 'center',
  },
  tabLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    maxWidth: '100%',
  },
  tabIconBubble: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suspended: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s4,
    gap: spacing.s4,
  },
  suspendedButton: { width: '100%', maxWidth: 320 },
});
