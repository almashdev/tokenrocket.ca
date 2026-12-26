import { registerRootComponent } from 'expo';
import { startErrorReports } from '@almash/kit/native-app/problem';
import { startVoice } from '@almash/kit/native-app/Speak';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import App from './App';
import app from './app.json';
import { glance } from './src/glance';
import { API_BASE, BUILD_HEADERS, getToken } from './src/session';

// an error never closes the app: it goes to the site's own error list
startErrorReports({ url: 'https://tokenrocket.ca/api/client-error', version: app.expo.version });

// an alert that reaches the closed app also renews the widget and the card
setBackgroundMessageHandler(getMessaging(), () => glance.run(true));

// "Speak instead of typing" and "Fill by voice" for clients and the team, once signed in (REQ-112)
startVoice({ base: API_BASE, name: 'TokenRocket', getToken, headers: () => BUILD_HEADERS });

registerRootComponent(App);
