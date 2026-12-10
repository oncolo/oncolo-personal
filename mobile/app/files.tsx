import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Btn, Chip, Empty, Input, T } from '../src/components/ui';
import { Row, list, remove, save } from '../src/db';
import { useTheme } from '../src/theme';

const catOf = (mime = '', name = '') => mime.startsWith('image/') ? 'Images' : mime === 'application/pdf' || /\.pdf$/i.test(name) ? 'PDFs' : mime.startsWith('audio/') ? 'Audio' : /text|word|sheet|presentation/.test(mime) ? 'Documents' : 'Other';
const CATS = ['All', 'Images', 'PDFs', 'Documents', 'Audio', 'Other'];

export default function Files() {
  const { c } = useTheme();
  const [rows, setRows] = useState<Row[]>([]); const [s, setS] = useState(''); const [cat, setCat] = useState('All'); const [preview, setPreview] = useState<Row | null>(null);
  const load = useCallback(async () => setRows(await list('files')), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const importFiles = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true }); if (r.canceled) return;
      const dir = FS.documentDirectory + 'files/'; await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      for (const a of r.assets) {
        const to = dir + Date.now() + '_' + a.name.replace(/[^\w.\-]/g, '_'); await FS.copyAsync({ from: a.uri, to });
        await save('files', { name: a.name, uri: to, mime: a.mimeType ?? '', size: a.size ?? 0, category: catOf(a.mimeType, a.name) });
      }
      load();
    } catch (e: any) { Alert.alert('Import failed', e.message); }
  };
  const open = async (f: Row) => {
    if (f.category === 'Images') return setPreview(f);
    try { if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: f.mime || undefined }); else Alert.alert('No app available to open this file'); }
    catch (e: any) { Alert.alert('Cannot open', e.message); }
  };
  const del = (f: Row) => Alert.alert('Delete file', f.name, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await FS.deleteAsync(f.uri, { idempotent: true }); await remove('files', f.id); load(); } }]);
  const shown = rows.filter((f) => (cat === 'All' || f.category === cat) && String(f.name).toLowerCase().includes(s.toLowerCase()));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList data={shown} keyExtractor={(f) => f.id} contentContainerStyle={{ padding: 16 }}
        ListHeaderComponent={<View>
          <Btn title="Import files" icon="cloud-upload" onPress={importFiles} />
          <View style={{ height: 12 }} /><Input value={s} onChangeText={setS} placeholder="Search files..." />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>{CATS.map((k) => <Chip key={k} label={k} active={cat === k} onPress={() => setCat(k)} />)}</ScrollView>
        </View>}
        ListEmptyComponent={<Empty icon="folder-open-outline" text="No files yet. Import documents, images or PDFs." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => open(item)} onLongPress={() => del(item)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.surface, padding: 12, borderRadius: 12, marginTop: 10 }}>
            {item.category === 'Images' ? <Image source={{ uri: item.uri }} style={{ width: 44, height: 44, borderRadius: 8 }} /> :
              <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: c.primary + '33', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={item.category === 'PDFs' ? 'document' : 'document-text'} size={22} color={c.primary} /></View>}
            <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: c.text }}>{item.name}</Text><T muted style={{ fontSize: 11 }}>{item.category} · {(Number(item.size) / 1024).toFixed(0)} KB · long-press to delete</T></View>
          </Pressable>
        )} />
      <Modal visible={!!preview} onRequestClose={() => setPreview(null)} animationType="fade">
        <Pressable onPress={() => setPreview(null)} style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center' }}>
          {preview && <Image source={{ uri: preview.uri }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />}
        </Pressable>
      </Modal>
    </View>
  );
}
