import type { Block, ViewDoc } from '@almash/kit/native-app/view';

// What the app shows in place of a page that cannot open: the reason, and the button that gets the person moving again. Pure.
const under = (path: string, p: string) => path === p || path.startsWith(`${p}/`);
export function errorDoc(code: string, message: string, path: string): ViewDoc | null {
  const staff = under(path, '/staff') || under(path, '/admin'), investor = under(path, '/investor');
  const go = (label: string, to: string, kind: 'primary' | 'quiet' = 'primary'): Block => ({ t: 'button', label, to, kind });
  const home = staff ? go('Open Today', '/staff') : investor ? go('Open the investor portal', '/investor') : under(path, '/account') ? go('Open your projects', '/account') : go('Open Services', '/services');
  if (code === 'auth') {
    const [who, to] = staff ? ['your staff account', '/sign-in'] : investor ? ['the investor portal', '/investor/sign-in'] : ['your client account', '/account/sign-in'];
    return { title: 'Sign in to see this', path, blocks: [{ t: 'p', text: `This page is part of ${who}. Your sign-in ended, or you have not signed in on this phone yet.` }, go('Sign in', to)] };
  }
  if (code === 'not_found') return { title: 'Page not found', path, blocks: [{ t: 'p', text: message }, home, ...(staff || investor ? [] : [go('Search the site', '/search', 'quiet')])] };
  if (code === 'refused') return { title: 'This page cannot open', path, blocks: [{ t: 'note', tone: 'warn', text: message }, home] };
  return null;
}
