import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { api, store, API_URL } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => store.get()?.user || null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    store.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('auth:logout', onLogout);
    (async () => {
      if (store.get()?.accessToken) {
        try {
          const { data } = await api.get('/auth/me');
          setUser(data.data);
          store.set({ ...store.get(), user: data.data });
        } catch { store.clear(); setUser(null); }
      }
      setReady(true);
    })();
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  const sendOtp = (mobile) => axios.post(`${API_URL}/admin/auth/send-otp`, { mobile });
  const verifyOtp = async (mobile, otp) => {
    const { data } = await axios.post(`${API_URL}/admin/auth/verify-otp`, { mobile, otp });
    const { user: u, accessToken, refreshToken } = data.data;
    store.set({ user: u, accessToken, refreshToken });
    setUser(u);
  };

  const can = (perm) => {
    const list = user?.role?.permissions || [];
    return list.includes('*') || list.includes(perm);
  };

  return <AuthContext.Provider value={{ user, ready, sendOtp, verifyOtp, logout, can }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
