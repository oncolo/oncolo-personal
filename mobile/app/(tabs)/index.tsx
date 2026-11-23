import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, Badge } from '../../src/components/ui';
import ModuleGrid from '../../src/components/ModuleGrid';
import { Row, kvGet, list } from '../../src/db';
import { sync } from '../../src/sync';
import { useAuth } from '../../src/auth';
import { useTheme } from '../../src/theme';
import { money, nowStr, today } from '../../src/utils';

type Data = { pending: number; dueToday: number; income: number; expense: number; upcoming: Row[]; learning: number; recent: { label: string; at: number }[]; hidden: string[] };
const TABLES: [string, string, string][] = [['tasks', 'title', 'Task'], ['transactions', 'category', 'Transaction'], ['notes', 'title', 'Note'], ['events', 'title', 'Event'], ['courses', 'title', 'Course'], ['projects', 'name', 'Project']];

export default function Home() {
  const { c } = useTheme();
  const { user, mode } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Data | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [tasks, tx, ev, co] = await Promise.all([list('tasks'), list('transactions'), list('events', { order: 'start_at ASC' }), list('courses')]);
    const month = today().slice(0, 7);
    const m = tx.filter((t) => String(t.date).startsWith(month));
    const recent: Data['recent'] = [];
    for (const [t, k, lbl] of TABLES) (await list(t, { order: 'updated_at DESC' })).slice(0, 3).forEach((r) => recent.push({ label: `${lbl}: ${r[k]}`, at: r.updated_at }));
    setD({
      pending: tasks.filter((t) => t.status !== 'done').length,
      dueToday: tasks.filter((t) => t.status !== 'done' && t.due_date === today()).length,
      income: m.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0),
      expense: m.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0),
      upcoming: ev.filter((e) => String(e.start_at) >= nowStr()).slice(0, 3),
      learning: co.length ? Math.round(co.reduce((s, x) => s + Number(x.progress || 0), 0) / co.length) : 0,
      recent: recent.sort((a, b) => b.at - a.at).slice(0, 5),
      hidden: JSON.parse((await kvGet('hidden_widgets')) || '[]'),
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); if (mode === 'online') sync().then(load); }, [load, mode]));
  const onRefresh = async () => { setRefreshing(true); if (mode === 'online') await sync(); await load(); setRefreshing(false); };
  const show = (k: string) => d && !d.hidden.includes(k);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const QuickAction = ({ icon, label, to, color }: { icon: any; label: string; to: string; color?: string }) => (
    <Pressable
      onPress={() => router.push(to as any)}
      style={({ pressed }) => ({
        flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 16,
        backgroundColor: (color ?? c.primary) + '18',
        borderWidth: 1, borderColor: (color ?? c.primary) + '30',
        opacity: pressed ? 0.75 : 1, gap: 6,
      })}>
      <Ionicons name={icon} size={22} color={color ?? c.primary} />
      <Text style={{ color: color ?? c.primary, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, gap: 16, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
      showsVerticalScrollIndicator={false}>

      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text style={{ color: c.muted, fontSize: 13, marginBottom: 2 }}>{greeting}</Text>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 }}>
            {user?.name ? user.name.split(' ')[0] : 'ONCO'} 👋
          </Text>
          <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            {mode === 'offline' ? ' · offline' : ''}
          </Text>
        </View>
        {mode === 'offline' && (
          <View style={{ backgroundColor: c.gold + '20', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: c.gold + '40' }}>
            <Text style={{ color: c.gold, fontSize: 11, fontWeight: '600' }}>OFFLINE</Text>
          </View>
        )}
      </View>

      {/* Quick actions */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <QuickAction icon="add-circle" label="Task" to="/tasks" />
        <QuickAction icon="cash" label="Expense" to="/finance" color={c.success} />
        <QuickAction icon="document-text" label="Note" to="/module/notes" color={c.secondary} />
        <QuickAction icon="sparkles" label="AI" to="/ai" color={c.accent} />
      </View>

      {/* Stats cards */}
      {d && show('tasks') && (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Tasks</Text>
            <Badge label={`${d.dueToday} today`} color={d.dueToday > 0 ? c.accent : c.muted} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, backgroundColor: c.primary + '15', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.primary, fontSize: 26, fontWeight: '800' }}>{d.pending}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>pending</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: c.success + '15', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.success, fontSize: 26, fontWeight: '800' }}>{d.dueToday}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>due today</Text>
            </View>
          </View>
        </Card>
      )}

      {d && show('finance') && (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>This Month</Text>
            <Badge label={d.income - d.expense >= 0 ? '▲ positive' : '▼ deficit'} color={d.income - d.expense >= 0 ? c.success : c.danger} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
            <View style={{ flex: 1, backgroundColor: c.success + '15', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.muted, fontSize: 11, marginBottom: 2 }}>INCOME</Text>
              <Text style={{ color: c.success, fontSize: 18, fontWeight: '700' }}>{money(d.income)}</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: c.danger + '15', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.muted, fontSize: 11, marginBottom: 2 }}>EXPENSES</Text>
              <Text style={{ color: c.danger, fontSize: 18, fontWeight: '700' }}>{money(d.expense)}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
            <Text style={{ color: c.muted, fontSize: 13 }}>Balance</Text>
            <Text style={{ color: d.income - d.expense >= 0 ? c.success : c.danger, fontWeight: '700', fontSize: 15 }}>{money(d.income - d.expense)}</Text>
          </View>
        </Card>
      )}

      {d && show('events') && d.upcoming.length > 0 && (
        <Card>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 15, marginBottom: 10 }}>Upcoming Events</Text>
          {d.upcoming.map((e) => (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.secondary + '20', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="calendar-outline" size={18} color={c.secondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }} numberOfLines={1}>{e.title}</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>{e.start_at}</Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      {d && show('learning') && (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Learning</Text>
            <Text style={{ color: c.secondary, fontWeight: '700', fontSize: 20 }}>{d.learning}%</Text>
          </View>
          <View style={{ height: 8, backgroundColor: c.border, borderRadius: 4 }}>
            <View style={{ width: `${d.learning}%` as any, height: 8, borderRadius: 4, backgroundColor: c.secondary }} />
          </View>
          <Text style={{ color: c.muted, fontSize: 12, marginTop: 6 }}>Average across all courses</Text>
        </Card>
      )}

      {/* Modules */}
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', letterSpacing: -0.3 }}>Explore</Text>
      <ModuleGrid />
    </ScrollView>
  );
}
