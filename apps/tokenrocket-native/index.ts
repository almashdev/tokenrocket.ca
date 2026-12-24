import { registerRootComponent } from 'expo';
import { startErrorReports } from '@almash/kit/native-app/problem';
import App from './App';
import app from './app.json';

// an error never closes the app: it goes to the site's own error list
startErrorReports({ url: 'https://tokenrocket.ca/api/client-error', version: app.expo.version });

registerRootComponent(App);
