import React, { useState } from 'react';
import { View } from 'react-native';
import CrudScreen from '../../src/components/CrudScreen';
import { Card, Chip, H, T } from '../../src/components/ui';
import { Row } from '../../src/db';
import { TX_CONFIG } from '../../src/moduleConfigs';
import { money, today } from '../../src/utils';
import { useTheme } from '../../src/theme';

function Report({ rows }: { rows: Row[] }) {
  const { c } = useTheme();
  const [period, setPeriod] = useState<'Month' | 'Year'>('Month');
  const prefix = period === 'Month' ? today().slice(0, 7) : today().slice(0, 4);
  const r = rows.filter((t) => String(t.date).startsWith(prefix));
  const sum = (type: string) => r.filter((t) => t.type === type).reduce((s, t) => s + Number(t.amount || 0), 0);
  const inc = sum('income'), exp = sum('expense');
  const byCat: Record<string, number> = {};
  r.filter((t) => t.type === 'expense').forEach((t) => { byCat[t.category] = (byCat[t.category] ?? 0) + Number(t.amount || 0); });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row' }}>{(['Month', 'Year'] as const).map((p) => <Chip key={p} label={p} active={period === p} onPress={() => setPeriod(p)} />)}</View>
      <T muted>{period === 'Month' ? 'This month' : 'This year'} · ETB</T>
      <T style={{ fontSize: 26, fontWeight: '800', marginVertical: 4 }}>{money(inc - exp)}</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T style={{ color: c.secondary }}>↑ {money(inc)}</T><T style={{ color: c.danger }}>↓ {money(exp)}</T>
      </View>
      {cats.length > 0 && <View style={{ marginTop: 14 }}><H>Spending by category</H>
        {cats.map(([k, v]) => (
          <View key={k} style={{ marginBottom: 8 }}>
            <T>{k} — {money(v)}</T>
            <View style={{ height: 8, backgroundColor: c.border, borderRadius: 4, marginTop: 3 }}><View style={{ width: `${(v / (cats[0][1] || 1)) * 100}%`, height: 8, borderRadius: 4, backgroundColor: c.primary }} /></View>
          </View>
        ))}</View>}
    </Card>
  );
}
export default function Finance() { return <CrudScreen {...TX_CONFIG} header={(rows) => <Report rows={rows} />} emptyText="No transactions yet. Tap + to add income or an expense." />; }
