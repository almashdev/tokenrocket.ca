import { registerRootComponent } from 'expo';
import { startErrorReports } from '@almash/kit/native-app/problem';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import App from './App';
import app from './app.json';
import { glance } from './src/glance';

// an error never closes the app: it goes to the site's own error list
startErrorReports({ url: 'https://tokenrocket.ca/api/client-error', version: app.expo.version });

// an alert that reaches the closed app also renews the widget and the card
setBackgroundMessageHandler(getMessaging(), () => glance.run(true));

registerRootComponent(App);
