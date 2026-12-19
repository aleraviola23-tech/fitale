import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Native (iOS/Android): a local notification is scheduled for the moment the rest ends,
 * so it fires even with the phone locked or the app in background.
 * While the app is open we show our own banner instead (see RestWatcher).
 */
let scheduledId: string | null = null;
let asked = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Ask for permission once (called from the "Completa serie" tap). */
export function prepareAlerts() {
  if (asked) return;
  asked = true;
  void askPermission();
}

async function askPermission() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('rest', {
        name: 'Fine recupero',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 300, 150, 300],
        sound: 'default',
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) await Notifications.requestPermissionsAsync();
  } catch {
    // notifications unavailable: the in-app alert still works
  }
}

export async function scheduleRestAlert(endsAt: number, body: string) {
  await cancelRestAlert();
  const seconds = Math.round((endsAt - Date.now()) / 1000);
  if (seconds < 2) return;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: { title: 'Recupero finito ⏱', body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId: 'rest' },
    });
  } catch {
    scheduledId = null;
  }
}

export async function cancelRestAlert() {
  const id = scheduledId;
  scheduledId = null;
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Feedback when the rest ends while the app is open. */
export function playRestDone() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** Short state of the rest notification, for the Profile screen. */
export function alertStatus(): string {
  return 'Ti avviso con una notifica quando finisce il recupero.';
}

/** Asks for permission if needed and sends a test in a few seconds. */
export async function testRestAlert(): Promise<boolean> {
  await askPermission();
  await scheduleRestAlert(Date.now() + 5000, 'Prova: inizia la serie 1!');
  return true;
}
