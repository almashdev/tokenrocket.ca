// The app's design kit is @almash/kit/native-app (build once). This file only binds it to TokenRocket's tokens.
import { createContext, useContext, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Frame } from '@almash/kit/native-app/Layout';
import { useBarTitle } from '@almash/kit/native-app/bar';
import { Button, H1, Screen as KitScreen } from '@almash/kit/native-app/ui';
import { space, type, useTheme } from '@almash/kit/native-app/theme';
import { ThemeProvider as KitTheme } from '@almash/kit/native-app/theme';
import { brand } from './theme';

export * from '@almash/kit/native-app/ui';
export { useTheme, HIT, space, radius, type, motion } from '@almash/kit/native-app/theme';
export const ThemeProvider = ({ children }: { children: ReactNode }) => <KitTheme theme={brand}>{children}</KitTheme>;

/** The kit's screen in a centred column, so a form never stretches across an iPad or an open iPhone Duo. */
export function Screen({ children, scroll, pad }: { children: ReactNode; scroll?: boolean; pad?: boolean }) {
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg }}><Frame><KitScreen scroll={scroll} pad={pad}>{children}</KitScreen></Frame></View>;
}
/** True on a tab of a portal, where the bar draws the page's name in large. */
export const OnTab = createContext(false);
/** The name of a hand-written page: once, in the bar's large title on a tab, else at the top of the page and in the bar after it scrolled away. */
export function PageTitle({ children }: { children: string }) {
  const tab = useContext(OnTab);
  useBarTitle(children, !tab);
  return tab ? null : <H1>{children}</H1>;
}
/** A page that did not load: what happened, in the middle of the screen, and one button to try again. */
export function Unreached({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: space.l }}>
      <View accessibilityLiveRegion="polite" style={{ width: '100%', maxWidth: 360, gap: space.m }}>
        <Text accessibilityRole="header" style={{ fontSize: type.h2, fontWeight: '700', color: c.text, textAlign: 'center' }}>This page did not load</Text>
        <Text style={{ fontSize: type.body, color: c.text2, textAlign: 'center' }}>{text}</Text>
        <Button title="Try again" onPress={onRetry} />
      </View>
    </View>
  );
}
