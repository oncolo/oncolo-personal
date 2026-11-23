import React, { createContext, useContext, useEffect, useState } from 'react';
import { ApiError, api, authRequest, loadBase, setTokens, getTokens } from './api';
import { kvGet, kvSet } from './db';
import { sync } from './sync';

export type User = { id: number; email: string; name: string };
type Mode = 'loading' | 'none' | 'online' | 'offline';
type AuthState = {
  user: User | null; mode: Mode;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  continueOffline: () => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
};
const Ctx = createContext<AuthState>(null as unknown as AuthState);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [mode, setMode] = useState<Mode>('loading');

  const setUser = (u: User) => { setUserState(u); kvSet('user', JSON.stringify(u)); };
  const finish = async (res: any) => {
    await setTokens(res.tokens); setUser(res.user); await kvSet('offline_mode', '0'); setMode('online'); sync();
  };

  useEffect(() => {
    (async () => {
      await loadBase();
      const cached = await kvGet('user');
      if ((await getTokens()) && cached) {
        setUserState(JSON.parse(cached)); setMode('online');
        api('/auth/me').then((r) => setUser(r.user)).catch((e) => { if (e instanceof ApiError && e.status === 401) { setUserState(null); setMode('none'); } });
        sync();
      } else setMode((await kvGet('offline_mode')) === '1' ? 'offline' : 'none');
    })();
  }, []);

  const value: AuthState = {
    user, mode, setUser,
    login: async (email, password) => finish(await authRequest('/auth/login', { email, password, device: 'ONCO Android' })),
    register: async (name, email, password) => finish(await authRequest('/auth/register', { name, email, password, device: 'ONCO Android' })),
    continueOffline: async () => { await kvSet('offline_mode', '1'); setMode('offline'); },
    logout: async () => {
      try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      await setTokens(null); await kvSet('offline_mode', '0'); setUserState(null); setMode('none');
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
