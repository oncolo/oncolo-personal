import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePlayer } from '../src/music/PlayerContext';
import { useTheme } from '../src/theme';
import { Empty } from '../src/components/ui';
import { mmss } from '../src/utils';

export default function NowPlaying() {
  const { c } = useTheme(); const p = usePlayer();
  if (!p.current) return <Empty icon="musical-notes" text="Nothing is playing" />;
  const Ic = ({ n, on, f, s = 26 }: { n: any; on?: boolean; f: () => void; s?: number }) => (
    <Pressable onPress={f} hitSlop={10}><Ionicons name={n} size={s} color={on ? c.secondary : c.text} /></Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: 'center' }}>
      <Stack.Screen options={{ title: 'Now Playing' }} />
      <View style={{ alignSelf: 'center', width: 260, height: 260, borderRadius: 28, backgroundColor: c.primary + '33', alignItems: 'center', justifyContent: 'center', marginBottom: 28 }}>
        <Ionicons name="musical-notes" size={96} color={c.primary} />
      </View>
      <Text numberOfLines={2} style={{ color: c.text, fontSize: 22, fontWeight: '700', textAlign: 'center' }}>{p.current.title}</Text>
      <Text style={{ color: c.muted, textAlign: 'center', marginTop: 4 }}>{p.current.artist || 'Local music'}</Text>
      <Slider style={{ marginTop: 24 }} minimumValue={0} maximumValue={p.duration || 1} value={p.position} onSlidingComplete={p.seek} minimumTrackTintColor={c.primary} maximumTrackTintColor={c.border} thumbTintColor={c.primary} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: c.muted }}>{mmss(p.position)}</Text><Text style={{ color: c.muted }}>{mmss(p.duration)}</Text></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', marginTop: 24 }}>
        <Ic n="shuffle" on={p.shuffle} f={p.toggleShuffle} />
        <Ic n="play-skip-back" f={p.prev} s={32} />
        <Pressable onPress={p.toggle} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={p.playing ? 'pause' : 'play'} size={36} color="#fff" />
        </Pressable>
        <Ic n="play-skip-forward" f={p.next} s={32} />
        <Ic n={p.repeat === 'one' ? 'repeat' : 'repeat'} on={p.repeat !== 'off'} f={p.cycleRepeat} />
      </View>
      <Text style={{ color: c.muted, textAlign: 'center', marginTop: 6, fontSize: 12 }}>Repeat: {p.repeat}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 8 }}>
        <Ionicons name="volume-low" size={20} color={c.muted} />
        <Slider style={{ flex: 1 }} minimumValue={0} maximumValue={1} value={p.volume} onValueChange={p.setVolume} minimumTrackTintColor={c.secondary} maximumTrackTintColor={c.border} thumbTintColor={c.secondary} />
        <Ionicons name="volume-high" size={20} color={c.muted} />
      </View>
    </View>
  );
}
