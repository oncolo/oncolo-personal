import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}
/** Schedule a local notification. `when` format: "YYYY-MM-DD HH:MM" (local time). */
export async function scheduleReminder(body: string, when?: string | null): Promise<void> {
  if (!when) return;
  const d = new Date(String(when).trim().replace(' ', 'T'));
  if (isNaN(d.getTime()) || d.getTime() <= Date.now()) return;
  try {
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync('default', { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH });
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'ONCO', body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d },
    });
  } catch { /* reminders are best-effort */ }
}
