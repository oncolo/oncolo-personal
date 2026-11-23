import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as LocalAuth from 'expo-local-authentication';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/theme';
import { AuthProvider, useAuth } from '../src/auth';
import { PlayerProvider } from '../src/music/PlayerContext';
import { Btn } from '../src/components/ui';
import { kvGet } from '../src/db';

function LockGate({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const [locked, setLocked] = useState<boolean | null>(null);
  const attempt = async () => {
    const r = await LocalAuth.authenticateAsync({ promptMessage: 'Unlock ONCO' });
    if (r.success) setLocked(false);
  };
  useEffect(() => {
    (async () => {
      const on = (await kvGet('biometric')) === '1';
      if (on) { setLocked(true); attempt(); } else setLocked(false);
    })();
  }, []);
  if (locked === null) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (locked)
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>ONCO is locked</Text>
        <Btn title="Unlock" icon="finger-print" onPress={attempt} />
      </View>
    );
  return <>{children}</>;
}

function Shell() {
  const { c, isDark } = useTheme();
  const { mode } = useAuth();
  const segs = useSegments();
  const router = useRouter();
  useEffect(() => {
    if (mode === 'loading') return;
    const onLogin = segs[0] === 'login';
    // If first-time launch with no mode selected, navigate to login
    if (mode === 'none' && !onLogin) {
      router.replace('/login');
    }
  }, [mode, segs, router]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerStyle: { backgroundColor: c.surface }, headerTintColor: c.text, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="player" options={{ presentation: 'modal', title: 'Now Playing' }} />
        <Stack.Screen name="ai" options={{ title: 'AI Assistant' }} />
        <Stack.Screen name="files" options={{ title: 'Files' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
      {mode === 'loading' && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={c.primary} />
        </View>
      )}
    </View>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <PlayerProvider>
            <LockGate><Shell /></LockGate>
          </PlayerProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
