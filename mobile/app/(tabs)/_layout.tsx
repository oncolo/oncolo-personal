import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs, useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme';
import MiniPlayer from '../../src/music/MiniPlayer';

const TABS = [
  { name: 'ai', title: 'AI', icon: 'chatbubbles', iconOff: 'chatbubbles-outline' },
  { name: 'index',   title: 'Home',    icon: 'sparkles',      iconOff: 'sparkles-outline' },
  { name: 'tasks',   title: 'Tasks',   icon: 'checkbox',      iconOff: 'checkbox-outline' },
  { name: 'music',   title: 'Music',   icon: 'musical-notes', iconOff: 'musical-notes-outline' },
  { name: 'finance', title: 'Finance', icon: 'wallet',        iconOff: 'wallet-outline' },
  { name: 'profile', title: 'Profile', icon: 'person',        iconOff: 'person-outline' },
] as const;

/** 2026 Navigation Bar:
 *  - High-aesthetic surface with subtle border
 *  - Floating MiniPlayer directly attached above tabs
 *  - Active tab capsule highlight indicator
 *  - Safe-area bottom padding for edge-to-edge screens
 */
function ModernTabBar() {
  const { c } = useTheme();
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={{
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
      paddingTop: 4,
    }}>
      <MiniPlayer />
      <View style={{
        flexDirection: 'row',
        paddingBottom: Math.max(insets.bottom, 8),
        paddingTop: 6,
        paddingHorizontal: 8,
        height: 56 + Math.max(insets.bottom, 8),
        alignItems: 'center',
      }}>
        {TABS.map((tab) => {
          const active = path === '/' ? tab.name === 'index' : path.includes(tab.name);
          return (
            <Pressable
              key={tab.name}
              onPress={() => router.push(tab.name === 'index' ? '/' : `/(tabs)/${tab.name}` as any)}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 4,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              {/* Active pill background effect */}
              <View style={{
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 16,
                paddingVertical: 4,
                borderRadius: 16,
                backgroundColor: active ? c.primary + '1F' : 'transparent',
              }}>
                <Ionicons
                  name={(active ? tab.icon : tab.iconOff) as any}
                  size={22}
                  color={active ? c.primary : c.muted}
                />
              </View>
              <Text style={{
                color: active ? c.primary : c.muted,
                fontSize: 11,
                fontWeight: active ? '700' : '500',
                marginTop: 2,
                letterSpacing: -0.1,
              }}>
                {tab.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={() => <ModernTabBar />}
      screenOptions={{
        headerStyle: {
          backgroundColor: c.surface,
          shadowColor: 'transparent',
          elevation: 0,
        },
        headerTitleStyle: {
          color: c.text,
          fontWeight: '800',
          fontSize: 18,
          letterSpacing: -0.3,
        },
        headerTintColor: c.text,
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index"   options={{ title: 'Home', headerShown: false }} />
      <Tabs.Screen name="tasks"   options={{ title: 'Tasks' }} />
      <Tabs.Screen name="music"   options={{ title: 'Music' }} />
      <Tabs.Screen name="finance" options={{ title: 'Finance' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
