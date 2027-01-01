// The app's entry on a Simulator only: .github/workflows/simulator-look.yml puts this file in the place of index.ts before it
// builds, so it is never in a build for a phone. It asks the demo stack on the same Mac (demo.ts) who should be signed in, keeps
// that made-up person's sign-in, and then starts the real app.
import { useEffect, useState, type ComponentType } from 'react';
import { registerRootComponent } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { startErrorReports } from '@almash/kit/native-app/problem';

// what the app would tell the site goes to the demo stack: the tour fails on it
startErrorReports({ url: 'http://127.0.0.1:3403/__error', version: 'tour' });
// typing and sending a photo, when the tour asks for it: before the app, which must see its changed list of fields
void (require('./scripts/sim/check') as { startSimCheck(): Promise<void> }).startSimCheck();

const opts = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
async function signIn() {
  (require('./src/lock') as { unlocked: () => void }).unlocked(); // the Simulator's passcode question would lie over every staff page
  const { token } = (await (await fetch('http://127.0.0.1:3403/__person')).json()) as { token: string | null };
  // somebody else: what the app knows about the last person goes. The same person keeps it, as on a phone that starts again with no signal
  if ((await SecureStore.getItemAsync('tokenrocket.token', opts)) !== token) await SecureStore.deleteItemAsync('tokenrocket.roles', opts);
  if (token) await SecureStore.setItemAsync('tokenrocket.token', token, opts); else await SecureStore.deleteItemAsync('tokenrocket.token', opts);
}
function Demo() {
  const [App, setApp] = useState<ComponentType | null>(null);
  useEffect(() => { signIn().catch((e) => console.error('no demo person', e)).finally(() => {
    // as index.ts does, so that Speak stands on the pages of the tour too
    const { API_BASE, BUILD_HEADERS, getToken } = require('./src/session') as { API_BASE: string; BUILD_HEADERS: Record<string, string>; getToken: () => Promise<string | null> };
    (require('@almash/kit/native-app/Speak') as { startVoice(o: object): void }).startVoice({ base: API_BASE, name: 'TokenRocket', getToken, headers: () => BUILD_HEADERS });
    const real = require('./App').default as ComponentType; setApp(() => real);
  }); }, []);
  return App ? <App /> : null;
}
registerRootComponent(Demo);
