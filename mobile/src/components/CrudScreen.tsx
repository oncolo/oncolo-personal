import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Row, list, remove, save } from '../db';
import { fmt } from '../utils';
import { useTheme } from '../theme';
import { Btn, Chip, Empty, Input } from './ui';

export type Field = { key: string; label: string; type?: 'text' | 'number' | 'multiline' | 'select' | 'bool'; options?: string[]; placeholder?: string };
export type RowAction = { label: string; run: () => void | Promise<void> };
export type CrudProps = {
  table: string; fields: Field[]; titleKey: string; subKeys?: string[]; defaults?: Row;
  filterKey?: string; order?: string; toggle?: { key: string; on: string; off: string };
  header?: (rows: Row[]) => React.ReactNode; rowFilter?: (r: Row) => boolean;
  rowAction?: (r: Row) => RowAction | null; afterSave?: (r: Row) => void; emptyText?: string;
};

const show = (k: string, v: any) => (k === 'progress' ? `${v}%` : k === 'minutes_studied' ? `${v} min` : ['amount', 'target', 'saved'].includes(k) ? fmt(v) : String(v));

export default function CrudScreen(p: CrudProps) {
  const { c } = useTheme();
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [editing, setEditing] = useState<Row | null>(null);

  const load = useCallback(async () => setRows(await list(p.table, { order: p.order })), [p.table, p.order]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filterOpts = p.filterKey ? p.fields.find((f) => f.key === p.filterKey)?.options ?? [] : [];
  const visible = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter((r) =>
      (!p.rowFilter || p.rowFilter(r)) &&
      (filter === 'All' || r[p.filterKey!] === filter) &&
      (!s || p.fields.some((f) => String(r[f.key] ?? '').toLowerCase().includes(s))));
  }, [rows, search, filter, p.rowFilter, p.filterKey, p.fields]);

  const onSave = async (form: Row): Promise<void> => {
    if (!String(form[p.titleKey] ?? '').trim()) return void Alert.alert('Required', 'Please fill in the main field.');
    const out: Row = { ...form };
    for (const f of p.fields) {
      if (f.type !== 'number') continue;
      if (out[f.key] === '' || out[f.key] == null) { out[f.key] = null; continue; }
      const n = Number(out[f.key]);
      if (isNaN(n)) return void Alert.alert('Invalid number', f.label);
      out[f.key] = n;
    }
    const id = await save(p.table, out);
    p.afterSave?.({ ...out, id });
    setEditing(null); load();
  };
  const onDelete = (r: Row) => Alert.alert('Delete', 'Delete this item?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await remove(p.table, r.id); setEditing(null); load(); } },
  ]);

  const headerEl = (
    <View>
      {p.header?.(rows)}
      <Input value={search} onChangeText={setSearch} placeholder="Search..." />
      {filterOpts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['All', ...filterOpts].map((o) => <Chip key={o} label={o} active={filter === o} onPress={() => setFilter(o)} />)}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={visible} keyExtractor={(r) => r.id} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled" ListHeaderComponent={headerEl}
        ListEmptyComponent={<Empty text={p.emptyText ?? 'Nothing here yet. Tap + to add.'} />}
        renderItem={({ item }) => {
          const done = p.toggle && item[p.toggle.key] === p.toggle.on;
          const sub = (p.subKeys ?? []).map((k) => (item[k] == null || item[k] === '' ? null : show(k, item[k]))).filter(Boolean).join(' · ');
          const act = p.rowAction?.(item);
          return (
            <Pressable onPress={() => setEditing(item)} style={{ backgroundColor: c.surface, borderRadius: 14, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: c.border }}>
              {p.toggle && (
                <Pressable hitSlop={12} onPress={async () => { await save(p.table, { ...item, [p.toggle!.key]: done ? p.toggle!.off : p.toggle!.on }); load(); }}>
                  <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={done ? c.secondary : c.muted} />
                </Pressable>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '600', fontSize: 15, textDecorationLine: done ? 'line-through' : 'none', opacity: done ? 0.6 : 1 }}>{String(item[p.titleKey])}</Text>
                {sub ? <Text style={{ color: c.muted, fontSize: 12, marginTop: 3 }}>{sub}</Text> : null}
              </View>
              {act && (
                <Pressable hitSlop={8} onPress={async () => { await act.run(); load(); }} style={{ backgroundColor: c.primary + '33', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
                  <Text style={{ color: c.primary, fontWeight: '600', fontSize: 12 }}>{act.label}</Text>
                </Pressable>
              )}
            </Pressable>
          );
        }}
      />
      <Pressable onPress={() => setEditing({ ...(p.defaults ?? {}) })} style={{ position: 'absolute', right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', elevation: 6 }}>
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
      {editing && <Form key={editing.id ?? 'new'} fields={p.fields} initial={editing} onSave={onSave} onDelete={editing.id ? () => onDelete(editing) : undefined} onClose={() => setEditing(null)} />}
    </View>
  );
}

function Form({ fields, initial, onSave, onDelete, onClose }: { fields: Field[]; initial: Row; onSave: (r: Row) => void; onDelete?: () => void; onClose: () => void }) {
  const { c } = useTheme();
  const [f, setF] = useState<Row>(initial);
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));
  return (
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' }}>
        <View style={{ backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%', padding: 18 }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            {fields.map((fl) => {
              if (fl.type === 'select')
                return (
                  <View key={fl.key} style={{ marginBottom: 12 }}>
                    <Text style={{ color: c.muted, fontSize: 12, marginBottom: 6 }}>{fl.label}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                      {fl.options!.map((o) => <Chip key={o} label={o} active={f[fl.key] === o} onPress={() => set(fl.key, o)} />)}
                    </View>
                  </View>
                );
              if (fl.type === 'bool')
                return (
                  <View key={fl.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <Text style={{ color: c.text }}>{fl.label}</Text>
                    <Switch value={!!f[fl.key]} onValueChange={(v) => set(fl.key, v ? 1 : 0)} trackColor={{ true: c.primary }} />
                  </View>
                );
              return (
                <Input key={fl.key} label={fl.label} placeholder={fl.placeholder} value={f[fl.key] == null ? '' : String(f[fl.key])}
                  onChangeText={(v) => set(fl.key, v)} keyboardType={fl.type === 'number' ? 'decimal-pad' : 'default'}
                  multiline={fl.type === 'multiline'} style={fl.type === 'multiline' ? { minHeight: 100, textAlignVertical: 'top' } : undefined} />
              );
            })}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <View style={{ flex: 1 }}><Btn title="Cancel" kind="ghost" onPress={onClose} /></View>
            {onDelete && <View style={{ flex: 1 }}><Btn title="Delete" kind="danger" onPress={onDelete} /></View>}
            <View style={{ flex: 1 }}><Btn title="Save" onPress={() => onSave(f)} /></View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
