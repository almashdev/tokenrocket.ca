import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { addPushToStartTokenListener } from 'expo-widgets';
import { createGlance, type GlanceAnswer, type LiveFactory, type HomeWidget } from '@almash/kit/native-app/glance';
import { report } from '@almash/kit/native-app/problem';
import home from './widgets/glance';
import live from './widgets/live';
import { look } from './widgets/look';
import { fcmToken } from './push';
import { getToken, platform, views } from './session';

// The widget, the Lock Screen card of a payment in progress (REQ-044). The server words all of it.
export const glance = createGlance({
  platform, app: Constants.expoConfig?.version ?? '', look, home: home as HomeWidget | null, live: live as LiveFactory | null, onStartToken: addPushToStartTokenListener,
  // a Simulator has no Firebase token: it shows the widget and the card, and the server is told nothing
  phone: async () => (Device.isDevice ? fcmToken() : null),
  // behind the Lock Screen the sign-in cannot be read: nothing changes until the phone is opened
  read: async (p) => { if (await getToken().then(() => false, () => true)) return null; const r = await views.post<Exclude<GlanceAnswer, 'out' | null> & { out?: boolean }>('/glance/phone', p); return !r.ok ? null : r.data.out ? 'out' : r.data; },
  card: (c) => views.post('/glance/card', c),
  report: (e, part) => report(e, `glance ${part}`)
});
