import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'https://shimlaapi.hbssuite.com/api/v1';
const KEY = 'so_admin_auth';

export const store = {
  get: () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  set: (v) => localStorage.setItem(KEY, JSON.stringify(v)),
  clear: () => localStorage.removeItem(KEY),
};

export const api = axios.create({ baseURL: `${API_URL}/admin` });

api.interceptors.request.use((config) => {
  const token = store.get()?.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Single refresh in flight, queued retries
let refreshing = null;
async function refresh() {
  const s = store.get();
  if (!s?.refreshToken) throw new Error('No session');
  const { data } = await axios.post(`${API_URL}/admin/auth/refresh`, { refreshToken: s.refreshToken });
  store.set({ ...s, ...data.data });
  return data.data.accessToken;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const url = original?.url || '';
    if (error.response?.status === 401 && !original._retry && !url.includes('/auth/')) {
      original._retry = true;
      try {
        refreshing = refreshing || refresh().finally(() => { refreshing = null; });
        const token = await refreshing;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        store.clear();
        window.dispatchEvent(new Event('auth:logout'));
      }
    }
    return Promise.reject(error);
  },
);

export const errMsg = (e) => {
  const d = e?.response?.data;
  if (d?.details) {
    const first = Object.entries(d.details)[0];
    if (first) return `${first[0]}: ${[].concat(first[1])[0]}`;
  }
  return d?.message || e?.message || 'Something went wrong';
};

// unwraps { success, data, meta }
export const get = (url, params) => api.get(url, { params }).then((r) => r.data);
export const post = (url, body) => api.post(url, body).then((r) => r.data.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data.data);
export const patch = (url, body) => api.patch(url, body).then((r) => r.data.data);
export const del = (url) => api.delete(url).then((r) => r.data.data);

// Server resizes + compresses per preset (backend services/images.js).
// Returns the Media doc: { url, size, originalSize, width, height, warning, ... }
export async function uploadImage(file, { alt = '', preset = 'general' } = {}) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('preset', preset);
  if (alt) fd.append('alt', alt);
  const { data } = await api.post('/media', fd);
  return data.data;
}

export async function download(url, params, filename) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href, download: filename });
  a.click();
  URL.revokeObjectURL(href);
}

// Public (non-admin) API, e.g. /customer/serviceability
export const pub = (url, params) => axios.get(`${API_URL}${url}`, { params }).then((r) => r.data);
