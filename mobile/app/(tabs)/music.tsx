import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import { Btn, Card, Chip, Empty, H, Input, T } from '../../src/components/ui';
import { Row, hash, kvGet, kvSet, list, remove, save } from '../../src/db';
import { api } from '../../src/api';
import { usePlayer, Track } from '../../src/music/PlayerContext';
import { useRouter } from 'expo-router';
import YouTubeModal, { YT } from '../../src/music/YouTubeModal';
import { useTheme } from '../../src/theme';

const EXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i;
const toTrack = (a: any): Track => ({ id: a.id, uri: a.uri ?? a.id, title: (a.filename ?? a.id).replace(EXT, '') });
const rowToTrack = (r: Row): Track => ({ id: r.ref, uri: r.ref, title: r.title, artist: r.artist });

export default function MusicScreen() {
  const { c } = useTheme();
  const [seg, setSeg] = useState<'Local' | 'YouTube' | 'Library'>('Local');
  const [menu, setMenu] = useState<Track | null>(null);
  const [yt, setYt] = useState<YT | null>(null);
  const player = usePlayer();
  const router = useRouter();
  const openYT = (v: YT) => {
    player.pause();
    // Navigate to a dedicated YouTube modal page
    router.push({ pathname: '/youtube-modal', params: { video: encodeURIComponent(JSON.stringify(v)) } });
  }; // two separate playback systems: never play both
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', padding: 14, paddingBottom: 4 }}>
        {(['Local', 'YouTube', 'Library'] as const).map((s) => <Chip key={s} label={s} active={seg === s} onPress={() => setSeg(s)} />)}
      </View>
      {seg === 'Local' && <LocalTab onMenu={setMenu} />}
      {seg === 'YouTube' && <YouTubeTab openYT={openYT} />}
      {seg === 'Library' && <LibraryTab openYT={openYT} />}
      <TrackMenu track={menu} onClose={() => setMenu(null)} />
      <YouTubeModal video={yt} onClose={() => setYt(null)} />
    </View>
  );
}

function LocalTab({ onMenu }: { onMenu: (t: Track) => void }) {
  const { c } = useTheme(); const p = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]); const [err, setErr] = useState(''); const [s, setS] = useState('');
  const load = useCallback(async () => {
    setErr(''); let found: Track[] = [];
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
      if (perm.granted) {
        let after: string | undefined; let more = true;
        while (more && found.length < 3000) {
          const r = await MediaLibrary.getAssetsAsync({ mediaType: 'audio', first: 500, after });
          found = found.concat(r.assets.map(toTrack)); after = r.endCursor; more = r.hasNextPage;
        }
      } else setErr('Audio permission denied. You can still add files manually.');
    } catch (e: any) { setErr(e.message ?? 'Could not read device audio'); }
    const picked: Track[] = JSON.parse((await kvGet('picked_tracks')) || '[]');
    setTracks([...picked, ...found]);
  }, []);
  useEffect(() => { load(); }, [load]);
  const addFiles = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return;
    const dir = FS.documentDirectory + 'music/'; await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
    const picked: Track[] = JSON.parse((await kvGet('picked_tracks')) || '[]');
    for (const a of r.assets) { const to = dir + Date.now() + '_' + a.name.replace(/[^\w.\-]/g, '_'); await FS.copyAsync({ from: a.uri, to }); picked.push({ id: to, uri: to, title: a.name.replace(EXT, '') }); }
    await kvSet('picked_tracks', JSON.stringify(picked)); load();
  };
  const shown = tracks.filter((t) => t.title.toLowerCase().includes(s.toLowerCase()));
  return (
    <FlatList data={shown} keyExtractor={(t) => t.id} contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
      ListHeaderComponent={<View>
        <Input value={s} onChangeText={setS} placeholder="Search your music..." />
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <View style={{ flex: 1 }}><Btn icon="add" kind="ghost" title="Add MP3 files" onPress={addFiles} /></View>
          <View style={{ flex: 1 }}><Btn icon="shuffle" title="Shuffle all" onPress={() => { if (shown.length) { if (!p.shuffle) p.toggleShuffle(); p.playQueue(shown, Math.floor(Math.random() * shown.length)); } }} /></View>
        </View>
        {err ? <Text style={{ color: c.danger, marginBottom: 8 }}>{err}</Text> : null}
      </View>}
      ListEmptyComponent={<Empty icon="musical-notes-outline" text="No audio found on this device. Tap “Add MP3 files”." />}
      renderItem={({ item, index }) => (
        <Pressable onPress={() => p.playQueue(shown, index)} onLongPress={() => onMenu(item)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: c.primary + '33', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={p.current?.id === item.id && p.playing ? 'volume-high' : 'musical-note'} size={20} color={c.primary} />
          </View>
          <Text numberOfLines={1} style={{ color: p.current?.id === item.id ? c.primary : c.text, flex: 1 }}>{item.title}</Text>
          <Pressable hitSlop={10} onPress={() => onMenu(item)}><Ionicons name="ellipsis-vertical" size={20} color={c.muted} /></Pressable>
        </Pressable>
      )} />
  );
}

function YouTubeTab({ openYT }: { openYT: (v: YT) => void }) {
  const { c } = useTheme();
  const [qs, setQs] = useState(''); const [res, setRes] = useState<YT[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [hist, setHist] = useState<Row[]>([]);
  const loadHist = useCallback(async () => setHist((await list('music_items', { where: "kind='search'", order: 'updated_at DESC' })).slice(0, 10)), []);
  useFocusEffect(useCallback(() => { loadHist(); }, [loadHist]));
  const search = async (term: string) => {
    const t = term.trim(); if (!t) return;
    setQs(t); setBusy(true); setErr('');
    try {
      const r = await api('/youtube/search?q=' + encodeURIComponent(t));
      setRes(r.items); await save('music_items', { id: 'search_' + hash(t.toLowerCase()), kind: 'search', source: 'youtube', ref: t, title: t }); loadHist();
    } catch (e: any) { setErr(e.message); setRes([]); }
    setBusy(false);
  };
  return (
    <FlatList data={res} keyExtractor={(v) => v.id} contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
      ListHeaderComponent={<View>
        <Input value={qs} onChangeText={setQs} placeholder="Search songs, artists..." returnKeyType="search" onSubmitEditing={() => search(qs)} />
        <Btn title="Search YouTube" icon="search" onPress={() => search(qs)} loading={busy} />
        {err ? <Text style={{ color: c.danger, marginTop: 10 }}>{err}</Text> : null}
        {hist.length > 0 && res.length === 0 && <View style={{ marginTop: 14 }}>
          <T muted>Recent searches</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>{hist.map((h) => <Chip key={h.id} label={h.title} onPress={() => search(h.title)} />)}</View>
        </View>}
      </View>}
      renderItem={({ item }) => (
        <Pressable onPress={() => openYT(item)} style={{ marginTop: 14 }}>
          {item.thumbnail ? <Image source={{ uri: item.thumbnail }} style={{ width: '100%', height: 190, borderRadius: 14, backgroundColor: c.surface }} /> : null}
          <Text numberOfLines={2} style={{ color: c.text, fontWeight: '600', marginTop: 6 }}>{item.title}</Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>{item.channel}</Text>
        </Pressable>
      )} />
  );
}

function LibraryTab({ openYT }: { openYT: (v: YT) => void }) {
  const { c } = useTheme(); const p = usePlayer();
  const [items, setItems] = useState<Row[]>([]); const [pls, setPls] = useState<Row[]>([]); const [name, setName] = useState('');
  const load = useCallback(async () => { setItems(await list('music_items')); setPls(await list('playlists')); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const play = (r: Row, group: Row[]) => {
    if (r.source === 'youtube') return openYT({ id: r.ref, title: r.title, channel: r.artist, thumbnail: r.thumbnail });
    const local = group.filter((x) => x.source === 'local'); p.playQueue(local.map(rowToTrack), local.findIndex((x) => x.id === r.id));
  };
  const del = (r: Row, t: string) => Alert.alert(t, 'Remove?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: async () => { await remove(r.table ?? 'music_items', r.id); load(); } }]);
  const Section = ({ title, kind, limit }: { title: string; kind: string; limit?: number }) => {
    const group = items.filter((i) => i.kind === kind).slice(0, limit ?? 100);
    return (
      <Card style={{ marginBottom: 14 }}>
        <H>{title}</H>
        {group.length === 0 && <T muted>Empty</T>}
        {group.map((r) => (
          <Pressable key={r.id} onPress={() => play(r, group)} onLongPress={() => del(r, title)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
            <Ionicons name={r.source === 'youtube' ? 'logo-youtube' : 'musical-note'} size={20} color={r.source === 'youtube' ? c.danger : c.primary} />
            <Text numberOfLines={1} style={{ color: c.text, flex: 1 }}>{r.title}</Text>
          </Pressable>
        ))}
        {group.length > 0 && <T muted style={{ fontSize: 11, marginTop: 4 }}>Long-press to remove</T>}
      </Card>
    );
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 30 }}>
      <Section title="Favorites" kind="fav" /><Section title="Recently played" kind="recent" limit={15} /><Section title="Saved YouTube links" kind="saved" />
      <Card>
        <H>Playlists</H>
        {pls.map((pl) => {
          const tr: Track[] = JSON.parse(pl.tracks || '[]');
          return (
            <Pressable key={pl.id} onPress={() => (tr.length ? p.playQueue(tr, 0) : Alert.alert('Empty playlist', 'Long-press a song in Local to add it.'))}
              onLongPress={() => Alert.alert(pl.name, 'Delete playlist?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await remove('playlists', pl.id); load(); } }])}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
              <Ionicons name="list" size={20} color={c.secondary} /><Text style={{ color: c.text, flex: 1 }}>{pl.name}</Text><T muted>{tr.length} songs</T>
            </Pressable>
          );
        })}
        <View style={{ marginTop: 10 }}>
          <Input value={name} onChangeText={setName} placeholder="New playlist name" />
          <Btn title="Create playlist" icon="add" onPress={async () => { if (!name.trim()) return; await save('playlists', { name: name.trim(), tracks: '[]' }); setName(''); load(); }} />
        </View>
      </Card>
    </ScrollView>
  );
}

function TrackMenu({ track, onClose }: { track: Track | null; onClose: () => void }) {
  const { c } = useTheme(); const [pls, setPls] = useState<Row[]>([]);
  useEffect(() => { if (track) list('playlists').then(setPls); }, [track]);
  if (!track) return null;
  const fav = async () => { await save('music_items', { id: 'fav_' + hash(track.uri), kind: 'fav', source: 'local', ref: track.uri, title: track.title, artist: track.artist ?? '' }); onClose(); };
  const add = async (pl: Row) => {
    const tr: Track[] = JSON.parse(pl.tracks || '[]');
    if (!tr.some((x) => x.uri === track.uri)) tr.push(track);
    await save('playlists', { ...pl, tracks: JSON.stringify(tr) }); onClose();
  };
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: c.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%' }}>
          <Text numberOfLines={1} style={{ color: c.text, fontWeight: '700', marginBottom: 10 }}>{track.title}</Text>
          <Btn icon="heart" title="Add to favorites" onPress={fav} />
          <Text style={{ color: c.muted, marginVertical: 10 }}>Add to playlist</Text>
          <ScrollView>{pls.length === 0 ? <T muted>No playlists yet — create one in Library.</T> : pls.map((pl) => <View key={pl.id} style={{ marginBottom: 8 }}><Btn kind="ghost" title={pl.name} onPress={() => add(pl)} /></View>)}</ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}
