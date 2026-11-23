import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { kvGet, kvSet } from './db';

// Auto-detect backend host:
// 1. On Web: localhost:4000
// 2. On Mobile: uses the Metro bundler host IP (e.g. 192.168.1.16), or defaults to 192.168.1.16:4000
function resolveDefaultBase(): string {
  if (Platform.OS === 'web') return 'http://localhost:4000';
  const host =
    Constants.expoConfig?.hostUri?.split(':')[0] ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri?.split(':')[0] ||
    (Constants as any).manifest?.debuggerHost?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:4000`;
  }
  return 'http://192.168.1.16:4000';
}

const defaultBase = resolveDefaultBase();
let base: string = defaultBase;
export const getBase = () => base;
export async function loadBase() {
  const v = await kvGet('server_url');
  if (v && !v.includes('10.0.2.2')) {
    base = v;
  } else {
    base = defaultBase;
  }
}
export async function setBase(u: string) { base = u.trim().replace(/\/+$/, ''); await kvSet('server_url', base); }

export type Tokens = { accessToken: string; refreshToken: string };
const TK = 'onco_tokens';

async function storeGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function storeSet(key: string, val: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
    return;
  }
  return SecureStore.setItemAsync(key, val);
}

async function storeDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    return;
  }
  return SecureStore.deleteItemAsync(key);
}

export async function getTokens(): Promise<Tokens | null> { const s = await storeGet(TK); return s ? JSON.parse(s) : null; }
export async function setTokens(t: Tokens | null) { if (t) await storeSet(TK, JSON.stringify(t)); else await storeDelete(TK); }

export class ApiError extends Error {
  status: number;
  constructor(m: string, s: number) { super(m); this.status = s; }
}

async function raw(path: string, opts: RequestInit, token?: string): Promise<any> {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(base + '/api' + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...((opts.headers as any) ?? {}) },
      signal: ctrl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(j.error || `HTTP ${r.status}`, r.status);
    return j;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(e?.name === 'AbortError' ? 'Request timed out' : 'Server unreachable (offline?)', 0);
  } finally { clearTimeout(to); }
}

export async function api(path: string, opts: RequestInit = {}): Promise<any> {
  const t = await getTokens();
  try { return await raw(path, opts, t?.accessToken); }
  catch (e) {
    if (e instanceof ApiError && e.status === 401 && t?.refreshToken) {
      try {
        const n = await raw('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: t.refreshToken }) });
        await setTokens(n.tokens);
        return await raw(path, opts, n.tokens.accessToken);
      } catch (e2) { if (e2 instanceof ApiError && e2.status === 401) await setTokens(null); throw e2; }
    }
    throw e;
  }
}
export const post = (p: string, b: any) => api(p, { method: 'POST', body: JSON.stringify(b) });
export const patch = (p: string, b: any) => api(p, { method: 'PATCH', body: JSON.stringify(b) });
export const del = (p: string) => api(p, { method: 'DELETE' });
export async function health() { return raw('/health', {}); }
export async function authRequest(path: '/auth/login' | '/auth/register', body: any) { return raw(path, { method: 'POST', body: JSON.stringify(body) }); }
