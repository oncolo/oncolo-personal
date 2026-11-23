import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { hash, kvGet, kvSet, save } from '../db';

export type Track = { id: string; uri: string; title: string; artist?: string; artwork?: string };
export type Repeat = 'off' | 'all' | 'one';
type Ctx = {
  queue: Track[]; index: number; current: Track | null; playing: boolean; position: number; duration: number;
  shuffle: boolean; repeat: Repeat; volume: number;
  playQueue: (q: Track[], i: number) => void; toggle: () => void; next: () => void; prev: () => void;
  seek: (s: number) => void; toggleShuffle: () => void; cycleRepeat: () => void; setVolume: (v: number) => void; pause: () => void;
};
const PlayerCtx = createContext<Ctx>(null as unknown as Ctx);
export const usePlayer = () => useContext(PlayerCtx);

/** LOCAL audio playback only. YouTube is a separate system (official embed) and never goes through this player. */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const player = useRef<AudioPlayer | null>(null);
  const st = useRef({ queue: [] as Track[], index: -1, shuffle: false, repeat: 'off' as Repeat });
  const pos = useRef(0);
  const pendingSeek = useRef(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>('off');
  const [volume, setVol] = useState(1);

  const persist = useCallback(() => {
    if (st.current.index < 0) return;
    kvSet('player', JSON.stringify({ queue: st.current.queue.slice(0, 500), index: st.current.index, position: pos.current, shuffle: st.current.shuffle, repeat: st.current.repeat })).catch(() => {});
  }, []);

  const loadTrack = useCallback((i: number, autoplay: boolean) => {
    const t = st.current.queue[i]; const p = player.current;
    if (!t || !p) return;
    st.current.index = i; setIndex(i); setDuration(0); setPosition(0); pos.current = 0;
    p.replace({ uri: t.uri });
    if (autoplay) {
      p.play();
      save('music_items', { id: 'recent_' + hash(t.uri), kind: 'recent', source: 'local', ref: t.uri, title: t.title, artist: t.artist ?? '' }).catch(() => {});
    }
    // Lock-screen / notification controls: only available in newer expo-audio releases (needs a dev build, not Expo Go).
    try { (p as any).setActiveForLockScreen?.(true, { title: t.title, artist: t.artist ?? '', artworkUrl: t.artwork }); } catch { /* unsupported in this version */ }
    persist();
  }, [persist]);

  const advance = useCallback((dir: 1 | -1, auto: boolean) => {
    const { queue: q, index: i, shuffle: sh, repeat: rp } = st.current;
    if (!q.length) return;
    const p = player.current;
    if (auto && rp === 'one') { p?.seekTo(0); p?.play(); return; }
    let n: number;
    if (sh && q.length > 1 && dir === 1) { do { n = Math.floor(Math.random() * q.length); } while (n === i); }
    else {
      n = i + dir;
      if (n >= q.length) { if (rp === 'all' || !auto) n = 0; else { p?.pause(); p?.seekTo(0); return; } }
      if (n < 0) n = q.length - 1;
    }
    loadTrack(n, true);
  }, [loadTrack]);

  useEffect(() => {
    const p = createAudioPlayer(null);
    player.current = p;
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      setPlaying(s.playing); setPosition(s.currentTime); pos.current = s.currentTime;
      if (s.duration) setDuration(s.duration);
      if (s.didJustFinish) advance(1, true);
    });
    (async () => { // restore persistent playback state (paused)
      try {
        const raw = await kvGet('player'); if (!raw) return;
        const s = JSON.parse(raw);
        st.current = { queue: s.queue ?? [], index: s.index ?? -1, shuffle: !!s.shuffle, repeat: s.repeat ?? 'off' };
        setQueue(st.current.queue); setShuffle(st.current.shuffle); setRepeat(st.current.repeat);
        if (st.current.queue[st.current.index]) { loadTrack(st.current.index, false); pendingSeek.current = s.position ?? 0; setPosition(s.position ?? 0); }
      } catch { /* ignore corrupt state */ }
    })();
    const iv = setInterval(persist, 5000);
    return () => { clearInterval(iv); sub.remove(); p.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value: Ctx = {
    queue, index, current: queue[index] ?? null, playing, position, duration, shuffle, repeat, volume,
    playQueue: (q, i) => { st.current.queue = q; setQueue(q); pendingSeek.current = 0; loadTrack(i, true); },
    toggle: () => {
      const p = player.current; if (!p || st.current.index < 0) return;
      if (p.playing) p.pause();
      else { if (pendingSeek.current) { p.seekTo(pendingSeek.current); pendingSeek.current = 0; } p.play(); }
    },
    pause: () => player.current?.pause(),
    next: () => advance(1, false), prev: () => { if (pos.current > 3) player.current?.seekTo(0); else advance(-1, false); },
    seek: (s) => { player.current?.seekTo(s); },
    toggleShuffle: () => { st.current.shuffle = !st.current.shuffle; setShuffle(st.current.shuffle); persist(); },
    cycleRepeat: () => { const n: Repeat = st.current.repeat === 'off' ? 'all' : st.current.repeat === 'all' ? 'one' : 'off'; st.current.repeat = n; setRepeat(n); persist(); },
    setVolume: (v) => { if (player.current) player.current.volume = v; setVol(v); },
  };
  return <PlayerCtx.Provider value={value}>{children}</PlayerCtx.Provider>;
}
