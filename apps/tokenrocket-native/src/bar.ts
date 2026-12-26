import { useMemo } from 'react';
import { Share } from 'react-native';
import { StackActions } from '@react-navigation/native';
import type { BarConfig } from '@almash/kit/native-app/bar';
import { BAR_MAP, barLinks } from './bar-map';
import { go, navRef } from './nav';
import { SITE } from './session';

/** The kit's bar for this person (App.tsx): the system's own on an iPhone, the drawn one on Android. */
export function useBar(roles: string[]): BarConfig {
  return useMemo(() => ({
    map: BAR_MAP, back: () => navRef.goBack(), canGoBack: () => navRef.isReady() && navRef.canGoBack(), home: () => go('/'),
    buttons: (at) => {
      const path = 'path' in at ? at.path.split(/[?#]/)[0]! : '', to = barLinks(path, roles), url = SITE + path;
      const link = (label: string, href: string | null, look = {}) => (href ? { label, ...look, onPress: () => go(href) } : null);
      return {
        alerts: link('Alerts', to.alerts), tasks: link('Tasks', to.tasks, { sf: 'checklist', icon: 'tasks' }), help: link('Guide', to.help), bug: link('Report a bug', to.bug, { sf: 'exclamationmark.bubble', icon: 'pencil' }),
        chat: link('Chat with us', to.chat, { sf: 'bubble.left.and.bubble.right', icon: 'chat' }), search: link('Search', to.search),
        account: link(roles.includes('client') ? 'Your profile' : 'Sign in', to.account),
        share: path ? { label: 'Share', onPress: () => { void Share.share({ message: url, url }).catch(() => undefined); } } : null,
        start: navRef.isReady() && (navRef.getRootState()?.routes.length ?? 0) > 2 ? { label: 'Back to the start', sf: 'house', icon: 'home', onPress: () => navRef.dispatch(StackActions.popToTop()) } : null
      };
    }
  }), [roles]);
}
