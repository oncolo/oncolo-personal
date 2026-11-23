import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import * as LocalAuth from 'expo-local-authentication';
import { Btn, Card, H, Input, T } from '../src/components/ui';
import { useTheme } from '../src/theme';
import { useAuth } from '../src/auth';
import { getBase, health, setBase } from '../src/api';
import { RESOURCES, kvGet, kvSet, q, wipeLocal } from '../src/db';
import { sync } from '../src/sync';
import { exportBackup, restoreBackup } from '../src/backup';

const WIDGETS: [string, string][] = [['tasks', 'Tasks summary'], ['finance', 'Income & expenses'], ['events', 'Upcoming events'], ['learning', 'Learning progress'], ['activity', 'Recent activity']];

export default function Settings() {
  const { c, isDark, setDark } = useTheme(); const { mode } = useAuth();
  const [server, setServer] = useState(getBase()); const [bio, setBio] = useState(false); const [hidden, setHidden] = useState<string[]>([]);
  const [stats, setStats] = useState(''); const [busy, setBusy] = useState('');
  const loadStats = async () => {
    const parts: string[] = [];
    for (const t of Object.keys(RESOURCES)) { const n = (await q(`SELECT COUNT(*) AS n FROM ${t} WHERE deleted=0`))[0].n; if (n) parts.push(`${t}: ${n}`); }
    const last = Number(await kvGet('last_sync')); setStats((parts.join(', ') || 'empty') + (last ? `\nLast sync: ${new Date(last).toLocaleString()}` : ''));
  };
  useEffect(() => { (async () => { setBio((await kvGet('biometric')) === '1'); setHidden(JSON.parse((await kvGet('hidden_widgets')) || '[]')); loadStats(); })(); }, []);
  const run = async (name: string, fn: () => Promise<void>) => { setBusy(name); try { await fn(); } catch (e: any) { Alert.alert('Error', e.message); } setBusy(''); loadStats(); };
  const toggleBio = async (v: boolean) => {
    if (v) {
      if (!(await LocalAuth.hasHardwareAsync()) || !(await LocalAuth.isEnrolledAsync())) return Alert.alert('Not available', 'No fingerprint/face is enrolled on this device.');
      const r = await LocalAuth.authenticateAsync({ promptMessage: 'Confirm to enable app lock' }); if (!r.success) return;
    }
    await kvSet('biometric', v ? '1' : '0'); setBio(v);
  };
  const toggleWidget = async (k: string, on: boolean) => { const n = on ? hidden.filter((h) => h !== k) : [...hidden, k]; setHidden(n); await kvSet('hidden_widgets', JSON.stringify(n)); };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} style={{ backgroundColor: c.bg }}>
      <Card>
        <H>Appearance & security</H>
        <Row2 label="Dark mode"><Switch value={isDark} onValueChange={setDark} trackColor={{ true: c.primary }} /></Row2>
        <Row2 label="Biometric app lock"><Switch value={bio} onValueChange={toggleBio} trackColor={{ true: c.primary }} /></Row2>
      </Card>
      <Card>
        <H>Dashboard widgets</H>
        {WIDGETS.map(([k, l]) => <Row2 key={k} label={l}><Switch value={!hidden.includes(k)} onValueChange={(v) => toggleWidget(k, v)} trackColor={{ true: c.primary }} /></Row2>)}
      </Card>
      <Card>
        <H>Server & sync</H>
        <Input label="Server URL" value={server} onChangeText={setServer} autoCapitalize="none" />
        <View style={{ gap: 8 }}>
          <Btn title="Save & test connection" kind="ghost" loading={busy === 'test'} onPress={() => run('test', async () => { await setBase(server); await health(); Alert.alert('Connected ✓'); })} />
          <Btn title="Sync now" icon="sync" loading={busy === 'sync'} disabled={mode !== 'online'} onPress={() => run('sync', async () => { const r = await sync(); Alert.alert(r.ok ? 'Synced ✓' : 'Sync failed', r.error ?? ''); })} />
        </View>
        {mode !== 'online' && <T muted style={{ marginTop: 6 }}>Sign in from Profile to enable cloud sync.</T>}
      </Card>
      <Card>
        <H>Backup & restore</H>
        <View style={{ gap: 8 }}>
          <Btn title="Export backup file" icon="download" loading={busy === 'exp'} onPress={() => run('exp', exportBackup)} />
          <Btn title="Restore from backup file" icon="push" kind="ghost" loading={busy === 'res'} onPress={() => run('res', async () => { const n = await restoreBackup(); if (n >= 0) Alert.alert('Restored', `${n} records imported.`); })} />
        </View>
      </Card>
      <Card>
        <H>Database</H>
        <T muted>Local SQLite — {stats}</T>
        <View style={{ marginTop: 10 }}>
          <Btn title="Erase all local data" kind="danger" onPress={() => Alert.alert('Erase local data', 'This deletes everything stored on this device. Synced data stays in the cloud.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Erase', style: 'destructive', onPress: () => run('wipe', wipeLocal) }])} />
        </View>
      </Card>
      <Card><H>About</H><T muted>ONCO PERSONAL OS v1.0.0{'\n'}Expo + React Native · Node.js API</T></Card>
    </ScrollView>
  );
  function Row2({ label, children }: { label: string; children: React.ReactNode }) {
    return <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}><Text style={{ color: c.text }}>{label}</Text>{children}</View>;
  }
}
