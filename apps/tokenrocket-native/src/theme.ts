import type { BrandTheme } from '@almash/kit/native-app/theme';

// TokenRocket's tokens, the same values as the site's src/app/globals.css. The site is dark only, so the app is too (REQ-117):
// both schemes hold the same colours and app.json asks the phone for its dark controls.
// The app draws small red text and white words on red with one token, so the site's red is one step brighter here: 4.5 to 1 both ways
// (native-style.json leaves that one and the tint out of the style check).
const dark: BrandTheme['dark'] = { ink: '#E52626', ink2: '#F87171', bg: '#020408', card: '#0A0C10', surface: '#14161B', text: '#FAFAFA', text2: '#B4B5B7', line: 'rgba(255,255,255,0.14)', accent: 'rgba(220,38,38,0.18)', accentInk: '#FFD23F', ok: '#4ADE80', warn: '#FFD23F', bad: '#FF6B6B', onInk: '#FFFFFF' };
// An outlined button and a choice not picked are white words, as on the site: red words beside a red button read as a warning.
export const brand: BrandTheme = { name: 'TokenRocket', dark, light: dark, look: { quiet: { color: '#FAFAFA' } } };
