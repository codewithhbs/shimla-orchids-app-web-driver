'use client';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://shimlaapi.hbssuite.com/api/v1';
const KEY = 'so_web_auth';

export const tokens = {
  get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set: (t) => localStorage.setItem(KEY, JSON.stringify(t)),
  clear: () => localStorage.removeItem(KEY),
};

export class ApiError extends Error {
  constructor(message, status, details) { super(message); this.status = status; this.details = details; }
}

let refreshing = null;
async function refresh() {
  const t = tokens.get();
  if (!t?.refreshToken) throw new ApiError('Session expired', 401);
  refreshing ??= fetch(`${API_URL}/customer/auth/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: t.refreshToken }),
  }).then(async (r) => {
    const b = await r.json().catch(() => ({}));
    if (!r.ok) { tokens.clear(); window.dispatchEvent(new Event('auth:logout')); throw new ApiError('Session expired', 401); }
    tokens.set({ ...t, ...b.data });
    return b.data.accessToken;
  }).finally(() => { refreshing = null; });
  return refreshing;
}

// api('/products', { params, method, body }) -> { data, meta }
export async function api(path, { method = 'GET', body, params, auth = true, retry = true } = {}) {
  const url = new URL(`${API_URL}/customer${path}`);
  Object.entries(params || {}).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
  const headers = { 'x-client': 'web' };
  const form = typeof FormData !== 'undefined' && body instanceof FormData; // browser sets the boundary
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  const t = auth ? tokens.get() : null;
  if (t?.accessToken) headers.Authorization = `Bearer ${t.accessToken}`;
  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined || form ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError('Network error. Check your internet.', 0);
  }
  if (res.status === 401 && t?.refreshToken && retry) {
    await refresh();
    return api(path, { method, body, params, auth, retry: false });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const field = json.details && typeof json.details === 'object' ? Object.entries(json.details).find(([, v]) => v?.length) : null;
    const msg = field ? `${field[0]}: ${[].concat(field[1])[0]}` : json.message || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, json.errors || json.details);
  }
  return { data: json.data, meta: json.meta };
}

export const get = (p, params) => api(p, { params }).then((r) => r.data);
export const post = (p, body) => api(p, { method: 'POST', body }).then((r) => r.data);
export const patch = (p, body) => api(p, { method: 'PATCH', body }).then((r) => r.data);
export const put = (p, body) => api(p, { method: 'PUT', body }).then((r) => r.data);
export const del = (p) => api(p, { method: 'DELETE' }).then((r) => r.data);

export function deviceId() {
  let id = localStorage.getItem('so_device');
  if (!id) { id = `web-${crypto.randomUUID()}`; localStorage.setItem('so_device', id); }
  return id;
}

export const loadScript = (src) => new Promise((resolve, reject) => {
  if (document.querySelector(`script[src="${src}"]`)) return resolve();
  const s = Object.assign(document.createElement('script'), { src, async: true, onload: resolve, onerror: () => reject(new Error(`Failed to load ${src}`)) });
  document.body.appendChild(s);
});
