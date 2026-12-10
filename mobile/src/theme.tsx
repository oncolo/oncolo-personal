import React, { createContext, useContext, useEffect, useState } from 'react';
import { kvGet, kvSet } from './db';

/** 2026 design palette — deeper darks, vibrant accents, glass-like surfaces */
export const dark = {
  bg: '#080C14',
  surface: '#0F1623',
  card: '#131C2E',
  primary: '#7C6DFA',       // rich indigo-violet
  secondary: '#00D2B4',     // teal accent
  accent: '#F97066',        // coral for highlights
  text: '#F0F4FF',
  subtext: '#B0BAD0',
  muted: '#6B7898',
  border: '#1E2A42',
  borderLight: '#243050',
  danger: '#FF5C6C',
  success: '#22D3A0',
  gold: '#F5B942',
};
export const light: typeof dark = {
  bg: '#F0F4FB',
  surface: '#FFFFFF',
  card: '#F8FAFE',
  primary: '#5A4FD6',
  secondary: '#009E88',
  accent: '#E8584E',
  text: '#0A0E1A',
  subtext: '#3D4A6B',
  muted: '#7080A0',
  border: '#DDE3EF',
  borderLight: '#EBF0FA',
  danger: '#D63B4B',
  success: '#1AAD84',
  gold: '#D4A030',
};
export type Colors = typeof dark;

const Ctx = createContext<{ c: Colors; isDark: boolean; setDark: (v: boolean) => void }>({ c: dark, isDark: true, setDark: () => {} });
export const useTheme = () => useContext(Ctx);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, set] = useState(true);
  useEffect(() => { kvGet('theme').then((v) => { if (v) set(v === 'dark'); }); }, []);
  const setDark = (v: boolean) => { set(v); kvSet('theme', v ? 'dark' : 'light'); };
  return <Ctx.Provider value={{ c: isDark ? dark : light, isDark, setDark }}>{children}</Ctx.Provider>;
}
