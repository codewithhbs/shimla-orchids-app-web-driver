// Axios client for /api/v1/customer.
// - Access token in memory + SecureStore; refresh token only in SecureStore (Keychain / Android Keystore).
// - 401 → one shared refresh request (concurrent calls wait for it), then the original call is retried.
// - Responses are unwrapped: `get('/x')` resolves to `{ data, meta }` from the server envelope.
import axios from "axios";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.apiUrl ||
  "https://shimlaapi.hbssuite.com/api/v1"
).replace(/\/$/, "");
export const BASE = `https://shimlaapi.hbssuite.com/api/v1/customer`;

const TOKENS = "so.tokens";
let tokens = null;
let onLogout = () => {};
export const setLogoutHandler = (fn) => {
  onLogout = fn;
};

export async function loadTokens() {
  try {
    tokens = JSON.parse((await SecureStore.getItemAsync(TOKENS)) || "null");
  } catch {
    tokens = null;
  }
  return tokens;
}
export async function saveTokens(t) {
  tokens = t
    ? { accessToken: t.accessToken, refreshToken: t.refreshToken }
    : null;
  if (tokens) await SecureStore.setItemAsync(TOKENS, JSON.stringify(tokens));
  else await SecureStore.deleteItemAsync(TOKENS);
}
export const accessToken = () => tokens?.accessToken;

export const api = axios.create({
  baseURL: BASE,
  timeout: 20000,
  headers: { "x-client": "app" },
});

api.interceptors.request.use((cfg) => {
  if (tokens?.accessToken)
    cfg.headers.Authorization = `Bearer ${tokens.accessToken}`;
  return cfg;
});

let refreshing = null;
async function refresh() {
  if (!tokens?.refreshToken) throw new Error("No session");
  refreshing ||= axios
    .post(
      `${BASE}/auth/refresh`,
      { refreshToken: tokens.refreshToken },
      { timeout: 15000 },
    )
    .then((r) => saveTokens(r.data.data))
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// Set by store/appStatus (avoids a circular import): called when the server says it is in maintenance
let onMaintenance = () => {};
export const setMaintenanceHandler = (fn) => {
  onMaintenance = fn;
};

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const cfg = error.config;
    const status = error.response?.status;
    if (status === 503 && error.response?.data?.code === "MAINTENANCE")
      onMaintenance(error.response.data.details || { maintenance: true });
    if (
      status === 401 &&
      cfg &&
      !cfg._retried &&
      !cfg.url.includes("/auth/") &&
      tokens?.refreshToken
    ) {
      cfg._retried = true;
      try {
        await refresh();
        return api(cfg);
      } catch (e) {
        // Refresh token expired/revoked: only log out on a real auth rejection, not on network errors
        if (e.response?.status === 401 || e.response?.status === 403) {
          await saveTokens(null);
          onLogout();
        }
        throw error;
      }
    }
    throw error;
  },
);

const unwrap = (r) => ({ data: r.data?.data, meta: r.data?.meta });
export const get = (url, params) => api.get(url, { params }).then(unwrap);

export const post = async (url, body, cfg) => {
  try {
    console.log('➡️ POST API:', url);
    console.log('Request Body:', { ...body, otp: body?.otp ? '******' : undefined });

    const r = await api.post(url, body, cfg);

    console.log('✅ API Response:', url);
    console.log('Response:', r.data);

    return r.data?.data;

  } catch (error) {
    console.error('❌ POST API ERROR:', url);
    console.error('Status:', error?.response?.status);
    console.error('Error:', error?.response?.data || error.message);

    throw error;
  }
};


export const put = (url, body) => api.put(url, body).then((r) => r.data?.data);
export const patch = (url, body) =>
  api.patch(url, body).then((r) => r.data?.data);
export const del = (url) => api.delete(url).then((r) => r.data?.data);

export function errMsg(e, fallback = "Something went wrong") {
  if (!e) return fallback;
  if (e.code === "ECONNABORTED") return "Request timed out. Please try again.";
  if (!e.response && e.isAxiosError) return "No internet connection";
  const d = e.response?.data;
  return (
    d?.message ||
    d?.error?.message ||
    (typeof d?.error === "string" ? d.error : null) ||
    e.message ||
    fallback
  );
}

// SWR fetcher: key is a path string or [path, params]
export const fetcher = (key) =>
  Array.isArray(key) ? get(key[0], key[1]) : get(key);
