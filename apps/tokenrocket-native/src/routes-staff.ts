import { createElement, type ComponentType } from 'react';

// Route table for the staff area: website route pattern (same :param style as the server views) to a screen component.
// Screens load on first use (require at render), so this table imports under node --test without the .tsx files.
type Screen = ComponentType<{ path: string }>;
const lazy = (load: () => Screen): Screen => (p) => createElement(load(), p);
const signIn = lazy(() => require('./screens/StaffSignIn').StaffSignIn);

export const staffRoutes: Array<[string, Screen]> = [
  ['/sign-in', signIn],
  // where the staff sign-in comes back (https://tokenrocket.ca/app/staff-callback, or the old tokenrocket://staff-callback)
  ['/staff-callback', signIn],
  ['/app/staff-callback', signIn],
  // every page under /staff (and /staff itself): its server view, behind the biometric unlock
  ['/staff/*', lazy(() => require('./screens/StaffView').StaffView)]
];
