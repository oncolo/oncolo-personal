import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { RESOURCES, Row, applyRow, db } from './db';

export async function exportBackup(): Promise<void> {
  const d = await db();
  const data: Record<string, Row[]> = {};
  for (const t of Object.keys(RESOURCES)) data[t] = (await d.getAllAsync<Row>(`SELECT * FROM ${t}`)).map(({ dirty, ...r }) => r);
  const path = FS.cacheDirectory + `onco-backup-${Date.now()}.json`;
  await FS.writeAsStringAsync(path, JSON.stringify({ app: 'onco', version: 1, data }));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(path, { mimeType: 'application/json', dialogTitle: 'Save ONCO backup' });
}
export async function restoreBackup(): Promise<number> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
  if (r.canceled) return -1;
  const json = JSON.parse(await FS.readAsStringAsync(r.assets[0].uri));
  if (json?.app !== 'onco' || typeof json.data !== 'object') throw new Error('Not an ONCO backup file');
  let n = 0;
  for (const [t, rows] of Object.entries(json.data) as [string, Row[]][]) {
    if (!RESOURCES[t] || !Array.isArray(rows)) continue;
    for (const row of rows) { if (row?.id) { await applyRow(t, row, 1); n++; } }
  }
  return n;
}
