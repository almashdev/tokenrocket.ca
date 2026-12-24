import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { getInitialNotification, getMessaging, getToken, onNotificationOpenedApp, onTokenRefresh, registerDeviceForRemoteMessages } from '@react-native-firebase/messaging';
import { api, platform } from './session';
import { safePath } from './path';

// Phone alerts: the site sends through Firebase Cloud Messaging on both platforms (@almash/kit/push; iPhone through
// APNs with the key in Firebase), so the app registers its FCM token, never the raw APNs one. The topics and quiet hours
// are the person's notification choices on the server.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }) });

const ASKED = 'tokenrocket.alerts-asked';
/** Android shows an alert only in a channel that exists; "alerts" is the one the site names in every message. */
const channel = () => (platform === 'android' ? Notifications.setNotificationChannelAsync('alerts', { name: 'Project alerts', description: 'Proposals, milestones, invoices and messages', importance: Notifications.AndroidImportance.HIGH }) : Promise.resolve(null));
async function fcmToken(): Promise<string> {
  if (platform === 'ios') await registerDeviceForRemoteMessages(getMessaging());
  return getToken(getMessaging());
}
const device = () => Device.modelName ?? 'Phone';

/** Whether to offer alerts: a real phone that was never asked, and nobody said "Not now". */
export async function canAskForAlerts(): Promise<boolean> {
  if (!Device.isDevice || (await SecureStore.getItemAsync(ASKED).catch(() => null))) return false;
  const p = await Notifications.getPermissionsAsync();
  return !p.granted && p.canAskAgain;
}
export const notNow = () => SecureStore.setItemAsync(ASKED, '1').catch(() => {});

export async function turnOnAlerts(): Promise<{ ok: boolean; message: string }> {
  if (!Device.isDevice) return { ok: false, message: 'Alerts work on a phone, not a simulator.' };
  await notNow();
  try {
    await channel();
    const cur = await Notifications.getPermissionsAsync();
    const p = cur.granted ? cur : await Notifications.requestPermissionsAsync();
    if (!p.granted) return { ok: false, message: 'Alerts are off for TokenRocket in your phone settings. Turn them on there, then try again.' };
    const r = await api.pushRegister(await fcmToken(), platform, device());
    return r.ok ? { ok: true, message: 'Alerts are on for this phone.' } : { ok: false, message: r.error };
  } catch { return { ok: false, message: 'This phone could not turn alerts on. Check your connection and try again.' }; }
}
let stopRefresh: (() => void) | null = null;
/** Re-register on every start and whenever Firebase rotates the token, so alerts never stop silently. */
export async function refreshAlerts(): Promise<void> {
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted || !Device.isDevice) return;
  await channel();
  await api.pushRegister(await fcmToken(), platform, device());
  stopRefresh?.();
  stopRefresh = onTokenRefresh(getMessaging(), (t: string) => { void api.pushRegister(t, platform, device()); });
}
export async function turnOffAlerts(): Promise<void> {
  stopRefresh?.();
  stopRefresh = null;
  const t = Device.isDevice ? await fcmToken().catch(() => null) : null;
  await api.pushRemove(t);
}

/** A tapped alert opens its page (`url` in the message's data), once, also when the tap started the app. */
export function onAlertTap(open: (path: string) => void): () => void {
  let last = { path: '', at: 0 };
  const tap = (url: unknown) => {
    const path = safePath(url);
    if (!path || (last.path === path && Date.now() - last.at < 5000)) return;
    last = { path, at: Date.now() };
    open(path);
  };
  const urlOf = (r: Notifications.NotificationResponse | null) => {
    const q = r?.notification.request;
    const remote = q?.trigger && 'remoteMessage' in q.trigger ? (q.trigger as { remoteMessage?: { data?: Record<string, unknown> } }).remoteMessage?.data?.url : undefined;
    return q?.content.data?.url ?? remote;
  };
  const a = Notifications.addNotificationResponseReceivedListener((r) => tap(urlOf(r)));
  const b = onNotificationOpenedApp(getMessaging(), (m) => tap(m.data?.url));
  Notifications.getLastNotificationResponseAsync().then((r) => tap(urlOf(r))).catch(() => {});
  getInitialNotification(getMessaging()).then((m) => tap(m?.data?.url)).catch(() => {});
  return () => { a.remove(); b(); };
}
