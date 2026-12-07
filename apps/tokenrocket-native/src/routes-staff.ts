import { createElement, type ComponentType } from 'react';

// Route table for the staff area: website route pattern (same :param style as the server views) to a screen component.
// A route with no entry here is drawn by the generic ViewScreen from its server view.
// Screens load on first use (require at render), so this table imports under node --test without the .tsx files.
type Screen = ComponentType<{ path: string }>;
const lazy = (load: () => Screen): Screen => (p) => createElement(load(), p);
const signIn = lazy(() => require('./screens/StaffSignIn').StaffSignIn);

// /staff-callback is where tokenrocket://staff-callback lands after the hub sign-in (not a website page).
export const staffRoutes: Array<[string, Screen]> = [
  ['/sign-in', signIn],
  ['/staff-callback', signIn]
];
