import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const TOKEN_KEY = 'rangers_parent_jwt';

export const API_BASE_URL =
  Constants.expoConfig?.extra?.apiBaseUrl || 'http://10.0.2.2:3000';

export async function getStoredToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearStoredToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = await getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json;
}

export const mobileApi = {
  login: (email, password) =>
    apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/api/auth/me'),
  forgotPassword: (email) =>
    apiRequest('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  getChildren: () => apiRequest('/api/parent/children'),
  getDashboard: (studentId) => apiRequest(`/api/parent/dashboard?studentId=${studentId}`),
  getNotifications: () => apiRequest('/api/notifications'),
  markNotificationRead: (id) => apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' }),
  registerDeviceToken: (token) =>
    apiRequest('/api/notifications/device-token', {
      method: 'POST',
      body: JSON.stringify({ token, platform: 'ANDROID' }),
    }),
  getGateways: () => apiRequest('/api/payments/create'),
  createOnlinePayment: (voucherId, gatewayCode, amount) =>
    apiRequest('/api/payments/create', {
      method: 'POST',
      body: JSON.stringify({ voucherId, gatewayCode, amount }),
    }),
  completeSandboxPayment: (transactionRef, outcome = 'SUCCESS') =>
    apiRequest('/api/payments/sandbox-complete', {
      method: 'POST',
      body: JSON.stringify({ transactionRef, outcome }),
    }),
};
