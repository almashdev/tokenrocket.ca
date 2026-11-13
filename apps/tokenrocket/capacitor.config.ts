import type { CapacitorConfig } from '@capacitor/cli';

// ported from carmacars apps/carmacars/capacitor.config.ts
// The TokenRocket app for the App Store and Google Play (docs/apps/publish.md). One app for clients and staff: it opens
// tokenrocket.ca/app, which sends a signed-in person to their portal and anyone else to the home page. The site itself is the app's screens, so every
// release of the site reaches the app at once; only native changes need a store update.
//
// What the shell adds (Apple guideline 4.2, minimum functionality): push alerts through Firebase Cloud Messaging
// (APNs on iPhone), the native camera for document and photo fields, Face ID and fingerprint unlock, deep links from
// emails and texts (universal links and app links), the share sheet, haptics, a black status bar and splash screen,
// and an offline screen bundled in the app (www/offline.html). The site finds the shell by the user agent below
// (src/lib/native/shell.ts, R2a) and talks to the plugins through @capacitor/core.
//
// No import other than the type: scripts/check-app.mjs reads this file with Node's type stripping, without installing.

const SITE = 'https://tokenrocket.ca';

/** The user agent token the site detects the app by. Keep in step with src/lib/native/shell.ts (APP_UA). */
export const APP_UA = 'TokenRocketApp/1';

const config: CapacitorConfig = {
  appId: 'ca.tokenrocket.app',
  appName: 'TokenRocket',
  webDir: 'www',
  backgroundColor: '#0a0a0a',
  loggingBehavior: 'debug',
  server: {
    // the live site; /app routes to the right portal
    url: `${SITE}/app`,
    // pages the app keeps inside itself: the site and Stripe's payment pages (card checks, 3-D Secure). Every other
    // link (Telegram, explorers, social pages, crypto invoices) opens in the phone's browser.
    allowNavigation: ['tokenrocket.ca', 'www.tokenrocket.ca', '*.stripe.com', '*.stripe.network', 'challenges.cloudflare.com'],
    // no connection, or the site did not answer: the bundled screen with Try again
    errorPath: 'offline.html',
    cleartext: false,
    androidScheme: 'https'
  },
  ios: {
    appendUserAgent: `${APP_UA} ios`,
    contentInset: 'automatic',
    backgroundColor: '#0a0a0a',
    // the web inspector only in debug builds
    webContentsDebuggingEnabled: false,
    // universal links and push alerts are handled by Capacitor's AppDelegate proxy (scripts/native-setup.mjs)
    handleApplicationNotifications: true
  },
  android: {
    appendUserAgent: `${APP_UA} android`,
    backgroundColor: '#0a0a0a',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    captureInput: true
  },
  plugins: {
    SplashScreen: {
      // hidden by the site once the first page has painted (the app shell, R2a), at most 4 s
      launchShowDuration: 4000,
      launchAutoHide: true,
      launchFadeOutDuration: 200,
      backgroundColor: '#0a0a0a',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: false,
      splashImmersive: false
    },
    StatusBar: {
      // light text and icons on the black header
      style: 'DARK',
      backgroundColor: '#0a0a0a',
      overlaysWebView: false
    },
    SystemBars: {
      insetsHandling: 'css',
      style: 'DARK'
    },
    FirebaseMessaging: {
      // an alert that arrives while the app is open still shows as a banner, with its sound
      presentationOptions: ['alert', 'badge', 'sound']
    },
    CapacitorHttp: { enabled: false },
    CapacitorCookies: { enabled: false }
  },
  experimental: {
    ios: {
      spm: {
        // @capacitor-firebase/messaging's Swift package identity (its README, Capacitor CLI 8.4 and later)
        packageOptions: { '@capacitor-firebase/messaging': { symlink: true } }
      }
    }
  }
};

export default config;
