import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Database layer for the MongoDB REST API.

function resolveDevApiUrl() {
  const hostCandidates = [
    Constants.expoConfig?.hostUri,
    Constants.manifest2?.extra?.expoClient?.hostUri,
    Constants.manifest?.debuggerHost,
  ].filter(Boolean);

  const hostUri = hostCandidates[0];
  const host = hostUri?.split(':')[0];

  return host ? `http://${host}:${getApiPort()}` : null;
}

const CONFIGURED_API_BASE =
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) ||
  null;
const authExpiredListeners = new Set();

function getApiPort() {
  const configuredPort =
    typeof process !== 'undefined'
      ? process.env?.EXPO_PUBLIC_API_PORT
      : null;
  const port = Number(configuredPort);
  return Number.isInteger(port) && port > 0 ? port : 3001;
}

export function subscribeAuthExpired(listener) {
  authExpiredListeners.add(listener);
  return () => authExpiredListeners.delete(listener);
}

function notifyAuthExpired() {
  authExpiredListeners.forEach(listener => listener());
}

function normalizeBaseUrl(value) {
  return value?.replace(/\/$/, '') || null;
}

function getApiBaseUrls() {
  const isWeb = Platform.OS === 'web';
  const isAndroidEmulator = Platform.OS === 'android' && Constants.isDevice === false;
  const isPhysicalDevice = Constants.isDevice === true;
  const candidates = isWeb
    ? [CONFIGURED_API_BASE, resolveDevApiUrl(), `http://localhost:${getApiPort()}`, `http://127.0.0.1:${getApiPort()}`]
    : [
        CONFIGURED_API_BASE,
        resolveDevApiUrl(),
        isAndroidEmulator ? `http://10.0.2.2:${getApiPort()}` : null,
        // On a physical phone localhost points to the phone itself.
        isPhysicalDevice ? null : `http://localhost:${getApiPort()}`,
      ];
  return candidates
    .map(normalizeBaseUrl)
    .filter((value, index, all) => value && all.indexOf(value) === index);
}

export async function getAuthToken() {
  try {
    return await AsyncStorage.getItem('auth_token');
  } catch {
    return null;
  }
}

async function getRefreshToken() {
  try {
    return await AsyncStorage.getItem('refresh_token');
  } catch {
    return null;
  }
}

function fetchWithTimeout(url, options, timeoutMs = 4000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() =>
    clearTimeout(id)
  );
}

async function requestApi(baseUrls, path, options = {}, token = null) {
  let res = null;
  let lastUrl = '';
  for (const baseUrl of baseUrls) {
    const url = `${baseUrl}${path}`;
    lastUrl = url;
    try {
      res = await fetchWithTimeout(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });
      break;
    } catch (_) {
      res = null;
    }
  }
  return { res, lastUrl };
}

async function refreshStoredTokens(baseUrls) {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    await setAuthTokens(null, null);
    return null;
  }

  const { res } = await requestApi(baseUrls, '/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
  if (!res) {
    const error = new Error('NETWORK_ERROR');
    error.code = 'NETWORK_ERROR';
    throw error;
  }
  if (!res?.ok) {
    await setAuthTokens(null, null);
    return null;
  }

  const tokens = await res.json();
  await setAuthTokens(tokens.token, tokens.refreshToken);
  return tokens.token;
}

async function apiFetch(path, options = {}) {
  const baseUrls = getApiBaseUrls();
  let token = await getAuthToken();
  let { res } = await requestApi(baseUrls, path, options, token);

  if (!res) {
    const error = new Error('NETWORK_ERROR');
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  const publicAuthPath = path.startsWith('/api/auth/');
  if (res.status === 401 && token && !publicAuthPath) {
    token = await refreshStoredTokens(baseUrls);
    if (!token) {
      notifyAuthExpired();
      throw new Error('Сессийн хугацаа дууслаа, дахин нэвтэрнэ үү.');
    }
    ({ res } = await requestApi(baseUrls, path, options, token));
    if (!res) {
      const error = new Error('NETWORK_ERROR');
      error.code = 'NETWORK_ERROR';
      throw error;
    }
  }

  if (!res.ok) {
    let body = {};
    try {
      body = await res.json();
    } catch (_) {}
    const code = body?.code || body?.error || 'UNKNOWN_ERROR';
    const error = new Error(code);
    error.code = code;
    error.status = res.status;
    error.details = body;
    throw error;
  }

  return res.json();
}

export async function setAuthToken(token) {
  return setAuthTokens(token, token ? await getRefreshToken() : null);
}

export async function setAuthTokens(token, refreshToken) {
  if (token) {
    await AsyncStorage.setItem('auth_token', token);
    if (refreshToken) await AsyncStorage.setItem('refresh_token', refreshToken);
    else await AsyncStorage.removeItem('refresh_token');
  } else {
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('refresh_token');
  }
}

export async function restoreAuthSession() {
  if (!(await getAuthToken())) return null;
  const response = await apiFetch('/api/auth/me');
  return response.user || null;
}

export async function authLogin(email, password) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function authRegister(userData) {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
}

export async function verifyEmailCode(email, code) {
  return apiFetch('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });
}

export async function resendEmailCode(email, purpose = 'verify_email') {
  return apiFetch('/api/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify({ email, purpose: purpose === 'password_reset' ? 'password_reset' : 'verify_email' }),
  });
}

export async function requestPasswordReset(email) {
  return apiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function verifyPasswordResetCode(email, code) {
  return apiFetch('/api/auth/verify-password-reset-code', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });
}

export async function resetPassword(email, code, password) {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, password }),
  });
}

export async function initDatabase() {
  await apiFetch('/api/health');
}

export async function isSeeded() {
  const data = await apiFetch('/api/meta/seeded');
  return Boolean(data?.seeded);
}

export async function loadState() {
  return apiFetch('/api/state');
}

export async function saveState(state) {
  return apiFetch('/api/state', {
    method: 'POST',
    body: JSON.stringify(state),
  });
}

export async function joinAuction(productId) {
  return apiFetch(`/api/auctions/${encodeURIComponent(productId)}/join`, { method: 'POST', body: '{}' });
}

export async function payPaymentWithWallet(paymentId) {
  return apiFetch(`/api/payments/${encodeURIComponent(paymentId)}/pay-with-wallet`, { method: 'POST', body: '{}' });
}

export async function cancelProduct(productId) {
  return apiFetch(`/api/admin/products/${encodeURIComponent(productId)}/cancel`, { method: 'POST', body: '{}' });
}

export async function seedDatabase(seedState) {
  await apiFetch('/api/seed', {
    method: 'POST',
    body: JSON.stringify(seedState),
  });
}
