// REQ-083: the public menu, built by the kit's SiteMenu. The Start a Project button stays the brand's own call to action.
import type { MenuItem } from '@almash/kit/site-menu';

export const MENU: MenuItem[] = [
  { label: 'Services', href: '/services', hint: 'What we do for your token' },
  { label: 'How we work', href: '/how-we-work', hint: 'From brief to launch' },
  { label: 'Free tools', href: '/tools', allLabel: 'All free tools', children: [
    { label: 'Launch readiness check', href: '/tools/launch-readiness' }, { label: 'Launch timeline planner', href: '/tools/launch-timeline' }, { label: 'Unlock schedule planner', href: '/tools/unlock-schedule' },
  ] },
  { label: 'Resources', href: '/guide', allLabel: 'Founder guide', children: [
    { label: 'Client guide', href: '/guide' }, { label: 'Playbooks', href: '/playbooks' }, { label: 'Compare', href: '/compare' }, { label: 'Crypto by coin', href: '/crypto' }, { label: 'FAQ', href: '/faq' },
  ] },
  { label: 'About', href: '/about' },
];
