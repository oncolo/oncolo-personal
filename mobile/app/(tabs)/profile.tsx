import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/auth';
import { Btn, Card, H, Input, T } from '../../src/components/ui';
import ModuleGrid from '../../src/components/ModuleGrid';
import { api, del, patch, post } from '../../src/api';
import { kvSet } from '../../src/db';
import { sync } from '../../src/sync';
import { wipeLocal } from '../../src/db';
import { useTheme } from '../../src/theme';

export default function Profile() {
  const { c } = useTheme(); const { user, mode, logout, setUser } = useAuth(); const router = useRouter();
  const [name, setName] = useState(user?.name ?? ''); const [cur, setCur] = useState(''); const [nw, setNw] = useState('');
  const [sessions, setSessions] = useState<any[]>([]); const [busy, setBusy] = useState(false);
  const loadSessions = useCallback(() => {
    if (mode === 'online') {
      api('/auth/sessions')
        .then((r) => setSessions(Array.isArray(r?.sessions) ? r.sessions : []))
        .catch(() => setSessions([]));
    }
  }, [mode]);
  useFocusEffect(useCallback(() => { loadSessions(); }, [loadSessions]));

  const doLogout = () => Alert.alert('Log out', 'Your data is synced to the cloud, then removed from this device.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: async () => {
      setBusy(true); const r = await sync(); setBusy(false);
      const finish = async () => { await logout(); await wipeLocal(); };
      if (r.ok) await finish();
      else Alert.alert('Sync failed', `${r.error}\n\nLogging out now will lose unsynced changes.`, [{ text: 'Stay logged in', style: 'cancel' }, { text: 'Log out anyway', style: 'destructive', onPress: finish }]);
    } },
  ]);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Card>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{user?.name || 'Offline user'}</Text>
        <T muted>{user?.email ?? 'Local-only mode — your data stays on this device.'}</T>
        {mode === 'offline' && <View style={{ marginTop: 12 }}><Btn title="Sign in to enable cloud sync" onPress={() => router.push('/login')} /></View>}
      </Card>
      {mode === 'online' && <>
        <Card>
          <H>Profile</H>
          <Input label="Display name" value={name} onChangeText={setName} />
          <Btn title="Save profile" onPress={async () => { try { const r = await patch('/auth/me', { name }); setUser(r.user); Alert.alert('Saved'); } catch (e: any) { Alert.alert('Error', e.message); } }} />
        </Card>
        <Card>
          <H>Change password</H>
          <Input label="Current password" value={cur} onChangeText={setCur} secureTextEntry />
          <Input label="New password (min 8)" value={nw} onChangeText={setNw} secureTextEntry />
          <Btn title="Change password" onPress={async () => { try { await post('/auth/change-password', { currentPassword: cur, newPassword: nw }); setCur(''); setNw(''); Alert.alert('Password changed', 'Other sessions were signed out.'); loadSessions(); } catch (e: any) { Alert.alert('Error', e.message); } }} />
        </Card>
        <Card>
          <H>Active sessions</H>
          {(sessions || []).map((s) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
              <View style={{ flex: 1 }}><T>{s.device || 'Unknown device'}{s.current ? ' (this device)' : ''}</T><T muted style={{ fontSize: 11 }}>{new Date(s.created_at).toLocaleString()}</T></View>
              {!s.current && <Btn title="Revoke" kind="ghost" onPress={async () => { await del('/auth/sessions/' + s.id); loadSessions(); }} />}
            </View>
          ))}
        </Card>
      </>}
      <H>More</H>
      <ModuleGrid />
      {mode === 'online' && <Btn title="Log out" kind="danger" icon="log-out" onPress={doLogout} loading={busy} />}
    </ScrollView>
  );
}
