import type { BrandTheme } from '@almash/kit/native-app/theme';

// TokenRocket's tokens, the same values as the site's src/app/globals.css (dark ink, rocket red). Dark is the brand.
export const brand: BrandTheme = {
  name: 'TokenRocket',
  dark: { ink: '#EF4444', ink2: '#F87171', bg: '#0A0A0A', card: '#15151D', surface: '#1E1E29', text: '#F4F3F7', text2: '#B6B3C2', line: 'rgba(244,243,247,0.14)', accent: 'rgba(239,68,68,0.16)', accentInk: '#FFD23F', ok: '#4ADE80', warn: '#FFD23F', bad: '#FF6B6B', onInk: '#14060D' },
  light: { ink: '#B91C1C', ink2: '#991B1B', bg: '#FBF8FB', card: '#FFFFFF', surface: '#F3EDF3', text: '#1B1620', text2: '#5D5668', line: 'rgba(27,22,32,0.13)', accent: 'rgba(185,28,28,0.1)', accentInk: '#6E5000', ok: '#1E7A4A', warn: '#8A5A00', bad: '#B3261E', onInk: '#FFFFFF' }
};
