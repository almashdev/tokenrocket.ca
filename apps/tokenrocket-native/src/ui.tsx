// The app's design kit is @almash/kit/native-app (build once). This file only binds it to TokenRocket's tokens.
import type { ReactNode } from 'react';
import { ThemeProvider as KitTheme } from '@almash/kit/native-app/theme';
import { brand } from './theme';

export * from '@almash/kit/native-app/ui';
export { useTheme, HIT, space, radius, type, motion } from '@almash/kit/native-app/theme';
export const ThemeProvider = ({ children }: { children: ReactNode }) => <KitTheme theme={brand}>{children}</KitTheme>;
