import React from 'react';
import { Linking, Modal, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../components/ui';
import { hash, save } from '../db';
import { useTheme } from '../theme';

export type YT = { id: string; title: string; channel?: string; thumbnail?: string };

/** Plays via the OFFICIAL YouTube embedded player only. No audio extraction, no ad bypass, no background playback. */
export default function YouTubeModal({ video, onClose }: { video: YT | null; onClose: () => void }) {
  const { c } = useTheme();
  if (!video) return null;
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="https://www.youtube.com/embed/${encodeURIComponent(video.id)}?playsinline=1&rel=0" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;
  const item = (kind: string, prefix: string) => save('music_items', { id: prefix + video.id, kind, source: 'youtube', ref: video.id, title: video.title, artist: video.channel ?? '', thumbnail: video.thumbnail ?? '' });
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingTop: 40, gap: 12 }}>
          <Pressable onPress={onClose} hitSlop={10}><Ionicons name="chevron-down" size={28} color={c.text} /></Pressable>
          <Text numberOfLines={2} style={{ color: c.text, fontWeight: '700', flex: 1 }}>{video.title}</Text>
        </View>
        <View style={{ height: 240, backgroundColor: '#000' }}>
          <WebView source={{ html, baseUrl: 'https://www.youtube.com' }} allowsFullscreenVideo javaScriptEnabled mediaPlaybackRequiresUserAction={false} originWhitelist={['*']} />
        </View>
        <View style={{ padding: 16, gap: 10 }}>
          <Text style={{ color: c.muted }}>{video.channel}</Text>
          <Btn icon="logo-youtube" title="Open in YouTube app" onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${video.id}`)} />
          <Btn icon="heart" kind="ghost" title="Add to favorites" onPress={() => { item('fav', 'fav_yt_'); }} />
          <Btn icon="bookmark" kind="ghost" title="Save link" onPress={() => { item('saved', 'saved_yt_'); }} />
        </View>
      </View>
    </Modal>
  );
}
export const ytHash = hash;
