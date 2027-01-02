import { createElement, type ComponentType } from 'react';

// Route table for the account area (REQ-094): the client portal, the investor portal and the emailed-link pages. The
// website's paths, so an email link (universal link) opens the same screen. Screens load on first use, so this table
// stays importable from node tests.
type Screen = ComponentType<{ path: string }>;
// require needs literal paths for the bundler: one line per screen file
const screens: Record<string, Screen> = {
  AccountView: (p) => createElement(require('./screens/AccountView').AccountView, p),
  AccountDelete: (p) => createElement(require('./screens/AccountDelete').AccountDelete, p),
  SignIn: (p) => createElement(require('./screens/SignIn').SignIn, p),
  Settings: (p) => createElement(require('./screens/Settings').Settings, p),
  InvestorView: (p) => createElement(require('./screens/InvestorView').InvestorView, p),
  InvestorSignIn: (p) => createElement(require('./screens/InvestorSignIn').InvestorSignIn, p),
  InvestorLink: (p) => createElement(require('./screens/InvestorSignIn').InvestorLink, p),
  Pay: (p) => createElement(require('./screens/Pay').Pay, p),
  Proposal: (p) => createElement(require('./screens/Proposal').Proposal, p),
  Review: (p) => createElement(require('./screens/Review').Review, p),
  MyRequest: (p) => createElement(require('./screens/MyRequest').MyRequest, p),
  Unsubscribe: (p) => createElement(require('./screens/Unsubscribe').Unsubscribe, p)
};
export const accountRoutes: Array<[string, Screen]> = ([
  ['/account', 'AccountView'], ['/account/projects/:id', 'AccountView'], ['/account/projects/:id/reports', 'AccountView'], ['/account/updates', 'AccountView'], ['/account/rewards', 'AccountView'], ['/account/profile', 'AccountView'],
  ['/account/notifications', 'Settings'], ['/account/delete', 'AccountDelete'], ['/account/join', 'AccountView'], ['/account/sign-in', 'SignIn'], ['/account/verify', 'SignIn'], ['/app/account-callback', 'SignIn'], ['/account-callback', 'SignIn'],
  ['/investor', 'InvestorView'], ['/investor/documents', 'InvestorView'], ['/investor/updates', 'InvestorView'], ['/investor/sign-in', 'InvestorSignIn'], ['/investor/in/:token', 'InvestorLink'],
  ['/pay/:token', 'Pay'], ['/proposal/:token', 'Proposal'], ['/review/:token', 'Review'], ['/approve/:token', 'Review'], ['/my-request/:token', 'MyRequest'], ['/unsubscribe', 'Unsubscribe']
] as Array<[string, string]>).map(([r, s]) => [r, screens[s]!]);
