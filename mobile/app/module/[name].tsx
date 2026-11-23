import React, { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import CrudScreen from '../../src/components/CrudScreen';
import { CalView, CalendarHeader, EVENT_CONFIG, MODULES, eventInRange } from '../../src/moduleConfigs';
import { Empty } from '../../src/components/ui';

export default function ModuleScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const [view, setView] = useState<CalView>('Week');
  if (name === 'events')
    return (
      <>
        <Stack.Screen options={{ title: 'Calendar' }} />
        <CrudScreen key={view} {...EVENT_CONFIG} rowFilter={eventInRange(view)} header={(rows) => <CalendarHeader view={view} setView={setView} rows={rows} />} emptyText="No events in this range." />
      </>
    );
  const m = MODULES[String(name)];
  if (!m) return <Empty text="Unknown module" />;
  return (<><Stack.Screen options={{ title: m.title }} /><CrudScreen {...m.cfg} /></>);
}
