const { saveReturnTo, consumeReturnTo } = require('./navigationState.cjs');

export function navigateToLogin(navigation, returnTo = null) {
  if (returnTo) saveReturnTo(returnTo);
  let currentNavigation = navigation;

  while (currentNavigation?.getParent?.()) {
    currentNavigation = currentNavigation.getParent();
  }

  currentNavigation?.navigate?.('Login');
}

export function navigateToVerifyEmail(navigation, email, returnTo = null) {
  if (returnTo) saveReturnTo(returnTo);
  let currentNavigation = navigation;
  while (currentNavigation?.getParent?.()) {
    currentNavigation = currentNavigation.getParent();
  }
  currentNavigation?.navigate?.('VerifyEmail', { email });
}

export function clearReturnTo() {
  consumeReturnTo();
}

export function resumeReturnTo(navigation) {
  const destination = consumeReturnTo();
  navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  if (!destination) return false;

  setTimeout(() => {
    if (destination.action === 'createListing') {
      navigation.navigate('ListingEditor');
    } else if (destination.action === 'joinAuction') {
      navigation.navigate('MainTabs', {
        screen: 'HomeTab',
        params: { screen: 'ProductDetail', params: { productId: destination.productId, autoJoin: true } },
      });
    } else if (destination.action === 'placeBid') {
      navigation.navigate('MainTabs', {
        screen: 'HomeTab',
        params: { screen: 'ProductDetail', params: { productId: destination.productId, openBid: true } },
      });
    } else if (destination.screen) {
      navigation.navigate(destination.screen, destination.params);
    }
  }, 0);
  return true;
}

export function navigateToRegister(navigation) {
  let currentNavigation = navigation;

  while (currentNavigation?.getParent?.()) {
    currentNavigation = currentNavigation.getParent();
  }

  currentNavigation?.navigate?.('Register');
}

export function navigateToInfoSection(navigation, initialSection) {
  let currentNavigation = navigation;

  while (currentNavigation?.getParent?.()) {
    currentNavigation = currentNavigation.getParent();
  }

  currentNavigation?.navigate?.('MainTabs', {
    screen: 'ProfileTab',
    params: {
      screen: 'Legal',
      params: { initialSection },
    },
  });
}
