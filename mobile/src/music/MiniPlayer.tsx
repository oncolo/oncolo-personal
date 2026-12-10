import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePlayer } from './PlayerContext';
import { useTheme } from '../theme';

export default function MiniPlayer() {
  const { c } = useTheme();
  const p = usePlayer();
  const router = useRouter();

  if (!p.current) return null;

  const progress = p.duration ? Math.min(100, Math.max(0, (p.position / p.duration) * 100)) : 0;

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
      <Pressable
        onPress={() => router.push('/player')}
        style={({ pressed }) => ({
          backgroundColor: c.card,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          overflow: 'hidden',
          opacity: pressed ? 0.92 : 1,
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        })}>
        {/* Progress bar line */}
        <View style={{ height: 2.5, backgroundColor: c.border, width: '100%' }}>
          <View style={{ height: 2.5, width: `${progress}%`, backgroundColor: c.primary }} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, gap: 12 }}>
          {/* Animated music badge */}
          <View style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: c.primary + '25',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: c.primary + '40',
          }}>
            <Ionicons name="musical-notes" size={19} color={c.primary} />
          </View>

          {/* Title & Artist */}
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text numberOfLines={1} style={{ color: c.text, fontWeight: '700', fontSize: 13, letterSpacing: -0.2 }}>
              {p.current.title}
            </Text>
            <Text numberOfLines={1} style={{ color: c.muted, fontSize: 11, marginTop: 1 }}>
              {p.current.artist || 'Local audio'}
            </Text>
          </View>

          {/* Action buttons */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Pressable
              hitSlop={12}
              onPress={p.toggle}
              style={({ pressed }) => ({
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: c.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}>
              <Ionicons name={p.playing ? 'pause' : 'play'} size={18} color="#fff" style={p.playing ? {} : { marginLeft: 2 }} />
            </Pressable>

            <Pressable
              hitSlop={12}
              onPress={p.next}
              style={({ pressed }) => ({
                width: 32,
                height: 32,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}>
              <Ionicons name="play-skip-forward" size={18} color={c.text} />
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
