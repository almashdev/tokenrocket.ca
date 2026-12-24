// REQ-083: the public menu, built by the kit's SiteMenu. The Start a Project button stays the brand's own call to action.
import type { MenuItem } from '@almash/kit/site-menu';

export const MENU: MenuItem[] = [
  { label: 'Services', href: '/services', hint: 'What we do for your token' },
  { label: 'How we work', href: '/how-we-work', hint: 'From brief to launch' },
  { label: 'Resources', href: '/guide', allLabel: 'Founder guide', children: [
    { label: 'Guide', href: '/guide' }, { label: 'Playbooks', href: '/playbooks' }, { label: 'Crypto by coin', href: '/crypto' }, { label: 'FAQ', href: '/faq' }, { label: 'Contact', href: '/contact' },
  ] },
  { label: 'About', href: '/about' },
];
