import Constants from 'expo-constants';
import { apiFetch, getAuthToken } from '../database/db';

function resolveDevProxyUrl() {
  const hostCandidates = [
    Constants.expoConfig?.hostUri,
    Constants.manifest2?.extra?.expoClient?.hostUri,
    Constants.manifest?.debuggerHost,
  ].filter(Boolean);

  const hostUri = hostCandidates[0];
  const host = hostUri?.split(':')[0];

  return host ? `http://${host}:8787` : null;
}

const paymentProxyBaseUrl = process.env.EXPO_PUBLIC_PAYMENT_PROXY_URL || resolveDevProxyUrl();

function ensurePaymentProxyUrl() {
  if (!paymentProxyBaseUrl) {
    throw new Error('EXPO_PUBLIC_PAYMENT_PROXY_URL is not configured. Start the payment proxy and set the proxy URL first.');
  }

  return paymentProxyBaseUrl.replace(/\/$/, '');
}

async function request(pathname, options = {}) {
  let response;
  await apiFetch('/api/auth/me');
  const token = await getAuthToken();
  if (!token) throw new Error('Төлбөр шалгахын өмнө нэвтэрнэ үү.');

  try {
    response = await fetch(`${ensurePaymentProxyUrl()}${pathname}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    throw new Error('Төлбөрийн сервис холбогдохгүй байна. `npm run payment:proxy` ажиллаж байгаа эсэх, мөн утас ба компьютер нэг сүлжээнд байгаа эсэхийг шалгана уу.');
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload?.error?.message || payload?.error || 'Payment request failed.');
  }

  return payload?.data;
}

export async function createBylCheckout(payload) {
  return request('/api/payments/byl/checkouts', {
    method: 'POST',
    body: { paymentId: payload?.paymentId },
  });
}

export async function getBylCheckout(checkoutId) {
  if (!checkoutId) {
    throw new Error('checkoutId is required.');
  }

  return request(`/api/payments/byl/checkouts/${checkoutId}`);
}
