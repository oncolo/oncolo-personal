import React, { useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { CrudProps } from './components/CrudScreen';
import { Card, Chip, H, T } from './components/ui';
import { Row, list, save } from './db';
import { scheduleReminder } from './notify';
import { addDays, fmt, money, today } from './utils';
import { useTheme } from './theme';

export const TASK_CONFIG: CrudProps = {
  table: 'tasks', titleKey: 'title', subKeys: ['priority', 'category', 'due_date', 'progress'], filterKey: 'status',
  toggle: { key: 'status', on: 'done', off: 'todo' }, defaults: { priority: 'medium', status: 'todo', progress: 0 },
  fields: [
    { key: 'title', label: 'Title' }, { key: 'description', label: 'Description', type: 'multiline' },
    { key: 'priority', label: 'Priority', type: 'select', options: ['low', 'medium', 'high'] },
    { key: 'status', label: 'Status', type: 'select', options: ['todo', 'in_progress', 'done'] },
    { key: 'category', label: 'Category' }, { key: 'tags', label: 'Tags (comma separated)' },
    { key: 'due_date', label: 'Deadline (YYYY-MM-DD)', placeholder: today() },
    { key: 'reminder_at', label: 'Reminder (YYYY-MM-DD HH:MM)', placeholder: `${today()} 09:00` },
    { key: 'progress', label: 'Progress %', type: 'number' },
  ],
  afterSave: (r) => scheduleReminder(`Task: ${r.title}`, r.reminder_at),
};

export const CATEGORIES = ['Food', 'Transport', 'Rent', 'Bills', 'Health', 'Education', 'Entertainment', 'Salary', 'Other'];
export const TX_CONFIG: CrudProps = {
  table: 'transactions', titleKey: 'category', subKeys: ['type', 'amount', 'note', 'date'], filterKey: 'type', order: 'date DESC, updated_at DESC',
  defaults: { type: 'expense', currency: 'ETB', date: today(), category: 'Food' },
  fields: [
    { key: 'type', label: 'Type', type: 'select', options: ['expense', 'income'] },
    { key: 'amount', label: 'Amount (ETB)', type: 'number' },
    { key: 'category', label: 'Category', type: 'select', options: CATEGORIES },
    { key: 'note', label: 'Note' }, { key: 'date', label: 'Date (YYYY-MM-DD)' },
  ],
};

function BudgetHeader({ rows }: { rows: Row[] }) {
  const { c } = useTheme();
  const [tx, setTx] = useState<Row[]>([]);
  useEffect(() => { list('transactions').then(setTx); }, [rows]);
  const month = today().slice(0, 7);
  const spent = (cat: string) => tx.filter((t) => t.type === 'expense' && t.category === cat && String(t.date).startsWith(month)).reduce((s, t) => s + Number(t.amount || 0), 0);
  const cur = rows.filter((b) => b.month === month);
  return (
    <Card style={{ marginBottom: 12 }}>
      <H>This month ({month})</H>
      {cur.length === 0 && <T muted>No budgets for this month. Add one with month = {month}.</T>}
      {cur.map((b) => {
        const s = spent(b.category); const pct = Math.min(100, (s / (Number(b.amount) || 1)) * 100);
        return (
          <View key={b.id} style={{ marginBottom: 10 }}>
            <T>{b.category}: {money(s)} / {money(b.amount)}</T>
            <View style={{ height: 8, backgroundColor: c.border, borderRadius: 4, marginTop: 4 }}>
              <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: s > Number(b.amount) ? c.danger : c.secondary }} />
            </View>
          </View>
        );
      })}
    </Card>
  );
}

// ---- recurring-event helpers for the calendar ----
const occursOn = (ev: Row, day: string): boolean => {
  const start = String(ev.start_at || '').slice(0, 10);
  if (!start) return false;
  if (day === start) return true;
  if (day < start) return false;
  const a = new Date(start + 'T00:00:00'), b = new Date(day + 'T00:00:00');
  switch (ev.recurrence) {
    case 'daily': return true;
    case 'weekly': return Math.round((+b - +a) / 864e5) % 7 === 0;
    case 'monthly': return a.getDate() === b.getDate();
    case 'yearly': return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
    default: return false;
  }
};
export type CalView = 'Day' | 'Week' | 'Month';
export const calRange = (v: CalView): string[] => {
  const t = today(); const n = v === 'Day' ? 1 : v === 'Week' ? 7 : 31;
  return Array.from({ length: n }, (_, i) => addDays(t, i));
};
export function CalendarHeader({ view, setView, rows }: { view: CalView; setView: (v: CalView) => void; rows: Row[] }) {
  const [tasks, setTasks] = useState<Row[]>([]);
  useEffect(() => { list('tasks').then(setTasks); }, [rows]);
  const days = calRange(view);
  const dl = tasks.filter((t) => t.status !== 'done' && t.due_date && days.includes(String(t.due_date)));
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        {(['Day', 'Week', 'Month'] as CalView[]).map((v) => <Chip key={v} label={v} active={view === v} onPress={() => setView(v)} />)}
      </View>
      {dl.length > 0 && (
        <Card style={{ marginBottom: 8 }}>
          <H>Task deadlines</H>
          {dl.map((t) => <T key={t.id}>• {t.due_date} — {t.title}</T>)}
        </Card>
      )}
    </View>
  );
}
export const eventInRange = (view: CalView) => (ev: Row) => calRange(view).some((d) => occursOn(ev, d));
export const EVENT_CONFIG: CrudProps = {
  table: 'events', titleKey: 'title', subKeys: ['start_at', 'end_at', 'recurrence'], order: 'start_at ASC',
  defaults: { recurrence: 'none', start_at: `${today()} 09:00` },
  fields: [
    { key: 'title', label: 'Title' }, { key: 'description', label: 'Description', type: 'multiline' },
    { key: 'start_at', label: 'Start (YYYY-MM-DD HH:MM)' }, { key: 'end_at', label: 'End (YYYY-MM-DD HH:MM)' },
    { key: 'recurrence', label: 'Repeat', type: 'select', options: ['none', 'daily', 'weekly', 'monthly', 'yearly'] },
    { key: 'reminder_at', label: 'Reminder (YYYY-MM-DD HH:MM)' },
  ],
  afterSave: (r) => scheduleReminder(`Event: ${r.title}`, r.reminder_at),
};

export const MODULES: Record<string, { title: string; cfg: CrudProps }> = {
  notes: { title: 'Notes', cfg: {
    table: 'notes', titleKey: 'title', subKeys: ['category', 'tags'], filterKey: 'category', defaults: { category: 'Personal', favorite: 0 },
    fields: [
      { key: 'title', label: 'Title' }, { key: 'content', label: 'Content', type: 'multiline' },
      { key: 'category', label: 'Category', type: 'select', options: ['Personal', 'Work', 'Ideas', 'Study'] },
      { key: 'tags', label: 'Tags (comma separated)' }, { key: 'favorite', label: 'Favorite', type: 'bool' },
    ],
    rowAction: (r) => ({ label: r.favorite ? '★' : '☆', run: () => void save('notes', { ...r, favorite: r.favorite ? 0 : 1 }) }),
  } },
  courses: { title: 'Learning', cfg: {
    table: 'courses', titleKey: 'title', subKeys: ['provider', 'status', 'progress', 'minutes_studied'], filterKey: 'status', defaults: { status: 'active', progress: 0, minutes_studied: 0 },
    fields: [
      { key: 'title', label: 'Course / goal' }, { key: 'provider', label: 'Platform / teacher' },
      { key: 'status', label: 'Status', type: 'select', options: ['planned', 'active', 'completed'] },
      { key: 'progress', label: 'Progress %', type: 'number' }, { key: 'minutes_studied', label: 'Minutes studied', type: 'number' },
      { key: 'notes', label: 'Notes / schedule', type: 'multiline' },
    ],
    rowAction: (r) => ({ label: '+25 min', run: () => void save('courses', { ...r, minutes_studied: Number(r.minutes_studied || 0) + 25 }) }),
  } },
  projects: { title: 'Projects', cfg: {
    table: 'projects', titleKey: 'name', subKeys: ['status', 'progress', 'deadline', 'tech_stack'], filterKey: 'status', defaults: { status: 'active', progress: 0 },
    fields: [
      { key: 'name', label: 'Project name' }, { key: 'description', label: 'Description', type: 'multiline' },
      { key: 'status', label: 'Status', type: 'select', options: ['idea', 'active', 'paused', 'done'] },
      { key: 'progress', label: 'Progress %', type: 'number' }, { key: 'deadline', label: 'Deadline (YYYY-MM-DD)' },
      { key: 'tech_stack', label: 'Tech stack' }, { key: 'repo_url', label: 'GitHub repository URL' },
    ],
    rowAction: (r) => (r.repo_url ? { label: 'Repo', run: () => void Linking.openURL(String(r.repo_url)) } : null),
  } },
  budgets: { title: 'Monthly budgets', cfg: {
    table: 'budgets', titleKey: 'category', subKeys: ['month', 'amount'], defaults: { month: today().slice(0, 7), category: 'Food' },
    fields: [
      { key: 'month', label: 'Month (YYYY-MM)' }, { key: 'category', label: 'Category', type: 'select', options: CATEGORIES },
      { key: 'amount', label: 'Budget (ETB)', type: 'number' },
    ],
    header: (rows) => <BudgetHeader rows={rows} />,
  } },
  goals: { title: 'Savings goals', cfg: {
    table: 'goals', titleKey: 'name', subKeys: ['saved', 'target', 'deadline'], defaults: { saved: 0 },
    fields: [
      { key: 'name', label: 'Goal' }, { key: 'target', label: 'Target (ETB)', type: 'number' },
      { key: 'saved', label: 'Saved so far (ETB)', type: 'number' }, { key: 'deadline', label: 'Deadline (YYYY-MM-DD)' },
    ],
    rowAction: (r) => ({ label: '+500', run: () => void save('goals', { ...r, saved: Number(r.saved || 0) + 500 }) }),
  } },
};
export { fmt };
