import React, { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Chip, Input, T } from '../../src/components/ui';
import { Row, list, q, save } from '../../src/db';
import { post } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useTheme } from '../../src/theme';

export default function AI() {
  const { c } = useTheme(); const { mode } = useAuth();
  const [conv, setConv] = useState('c_' + Date.now()); const [msgs, setMsgs] = useState<Row[]>([]); const [text, setText] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [hist, setHist] = useState<Row[]>([]); const [showHist, setShowHist] = useState(false);
  const ref = useRef<FlatList>(null);
  const load = useCallback(async (id: string) => setMsgs(await list('ai_messages', { where: 'conversation_id=?', params: [id], order: 'rowid ASC' })), []);
  const loadHist = async () => setHist(await q(`SELECT conversation_id, MIN(content) AS first, MAX(updated_at) AS at FROM ai_messages WHERE deleted=0 AND role='user' GROUP BY conversation_id ORDER BY at DESC LIMIT 30`));
  useFocusEffect(useCallback(() => { load(conv); }, [load, conv]));

  const send = async (content: string) => {
    const t = content.trim(); if (!t || busy) return;
    if (mode !== 'online') return setErr('The AI assistant needs an account and internet connection. Sign in from Profile.');
    setErr(''); setText(''); setBusy(true);
    try {
      await save('ai_messages', { role: 'user', content: t, conversation_id: conv });
      const all = await list('ai_messages', { where: 'conversation_id=?', params: [conv], order: 'rowid ASC' });
      setMsgs(all);
      const r = await post('/ai/chat', { messages: all.slice(-20).map((m) => ({ role: m.role, content: m.content })) });
      await save('ai_messages', { role: 'assistant', content: r.reply || '(empty reply)', conversation_id: conv });
    } catch (e: any) { setErr(e.message); }
    await load(conv); setBusy(false);
  };
  const quick = {
    'Plan my day': async () => { const ts = (await list('tasks', { where: "status<> 'done'" })).slice(0, 20); return `Here are my pending tasks:\n${ts.map((t) => `- ${t.title} (priority ${t.priority ?? 'n/a'}, due ${t.due_date ?? 'n/a'})`).join('\n') || '(none)'}\nPlan my day with a prioritized schedule.`; },
    'Summarize last note': async () => { const n = (await list('notes'))[0]; return n ? `Summarize this note in a few bullet points:\n\n${n.title}\n${n.content ?? ''}` : ''; },
    'Study tips': async () => { const cs = (await list('courses', { where: "status<> 'completed'" })).slice(0, 10); return `I am learning: ${cs.map((x) => x.title).join(', ') || 'programming'}. Suggest a weekly study plan and tips.`; },
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12 }}>
        <Btn title="New chat" kind="ghost" icon="add" onPress={() => { setConv('c_' + Date.now()); setMsgs([]); }} />
        <Btn title="History" kind="ghost" icon="time" onPress={async () => { await loadHist(); setShowHist(true); }} />
      </View>
      <FlatList ref={ref} data={msgs} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 14, gap: 10 }}
        onContentSizeChange={() => ref.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<View style={{ padding: 30, alignItems: 'center' }}><Ionicons name="sparkles" size={44} color={c.primary} /><T muted style={{ textAlign: 'center', marginTop: 8 }}>Ask anything, or use a quick action below.</T></View>}
        renderItem={({ item }) => (
          <View style={{ alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', backgroundColor: item.role === 'user' ? c.primary : c.surface, padding: 12, borderRadius: 16 }}>
            <Text selectable style={{ color: item.role === 'user' ? '#fff' : c.text }}>{item.content}</Text>
          </View>
        )}
      />
      {err ? <Text style={{ color: c.danger, paddingHorizontal: 14 }}>{err}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, paddingHorizontal: 12, paddingTop: 8 }}>
        {(Object.keys(quick) as (keyof typeof quick)[]).map((k) => <Chip key={k} label={k} onPress={async () => { const p = await quick[k](); if (p) send(p); else setErr('Nothing to work with yet.'); }} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', padding: 12, gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}><Input value={text} onChangeText={setText} placeholder="Message ONCO..." multiline style={{ maxHeight: 120, marginBottom: 0 }} /></View>
        <Pressable onPress={() => send(text)} disabled={busy} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1 }}>
          <Ionicons name={busy ? 'hourglass' : 'send'} size={20} color="#fff" />
        </Pressable>
      </View>
      <Modal visible={showHist} animationType="slide" onRequestClose={() => setShowHist(false)}>
        <View style={{ flex: 1, backgroundColor: c.bg, padding: 16, paddingTop: 50 }}>
          <Btn title="Close" kind="ghost" onPress={() => setShowHist(false)} />
          <ScrollView style={{ marginTop: 12 }}>
            {hist.length === 0 && <T muted>No conversations yet.</T>}
            {hist.map((h) => (
              <Pressable key={h.conversation_id} onPress={() => { setConv(h.conversation_id); setShowHist(false); }} style={{ backgroundColor: c.surface, padding: 14, borderRadius: 12, marginBottom: 8 }}>
                <T>{String(h.first).slice(0, 80)}</T><T muted style={{ fontSize: 11 }}>{new Date(h.at).toLocaleString()}</T>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
