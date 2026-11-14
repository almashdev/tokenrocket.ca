import type { Deck } from '@almash/kit/learn';

// The investor deck's slides (kit learn): see docs/kit/guides-academy-deck.md in the platform repo. Every figure names
// its source (the handoff pack and the build plan); traction, prices and financials stay "to confirm" until real,
// sourced numbers exist. The old site's results stats have no proof on file and are not used here.
export const deck: Deck = {
  business: 'TokenRocket',
  title: 'TokenRocket: investor deck',
  asOf: '2026-11-14',
  slides: [
    { kind: 'title', title: 'TokenRocket', subtitle: 'Launch and growth services for Web3 projects. No fluff. No guesswork.' },
    { kind: 'points', title: 'The problem', points: [
      'Web3 teams have to plan tokenomics, build a community and run campaigns at the same time as they build.',
      'Many agencies sell vanity metrics and promises about prices and listings.',
      'Briefs get lost in inboxes: the old site kept no record of an enquiry.'
    ] },
    { kind: 'points', title: 'Our answer', points: [
      'One team for launch strategy, community growth, KOL distribution, quest campaigns, marketing and retention.',
      'Four steps: discovery, strategy, execution, scale.',
      'Plain claims only: we never promise token prices, listings or returns.'
    ] },
    { kind: 'points', title: 'The product today', points: [
      'Public site with a Start a Project form that saves every enquiry and confirms it by email.',
      'Service on chain and cost pages built from live chain figures, each with its source and date.',
      'Staff portal: leads, enquiries, live visitors, the shared phone line, alerts.',
      'Admin: settings, search pages, results stats with sources, emails, team, audit, site health, training.'
    ] },
    { kind: 'figures', title: 'What we offer', figures: [
      { label: 'Services on the site', value: '6', source: 'docs/handoff/EXISTING.md, content worth keeping' },
      { label: 'Steps in our process', value: '4', source: 'docs/handoff/EXISTING.md, process' },
      { label: 'Chains at launch', value: '10', source: 'docs/handoff/SEO_PAGES.md, launch sitemap' }
    ] },
    { kind: 'points', title: 'Revenue model', points: [
      'Clients pay for the services we deliver, on a proposal and statement of work they sign.',
      'Our starting price per service is entered by an Admin and shown on the pages.',
      'Prices, margins and average project size: to confirm.'
    ], note: 'Proposals, e-sign and invoices are release R2 in docs/handoff/BUILD_PLAN.md.' },
    { kind: 'figures', title: 'Search reach', figures: [
      { label: 'Launch sitemap', value: '745 pages', source: 'docs/handoff/SEO_PAGES.md, header table' },
      { label: 'Addressable without the country layer', value: 'about 1.29 million', source: 'docs/handoff/SEO_PAGES.md, honest read' }
    ], note: 'A page is indexed only with fresh, sourced figures and our own price; the realistic indexed set is tens of thousands at most.' },
    { kind: 'figures', title: 'Traction', figures: [
      { label: 'Projects delivered', value: 'to confirm', source: 'Admin, Search pages, projects delivered per chain' },
      { label: 'Enquiries received', value: 'to confirm', source: 'Staff portal, Enquiries, once live' }
    ], note: 'The old site showed community, user and launch counts with no proof on file; they stay hidden until a source is entered.' },
    { kind: 'points', title: 'Operations', points: [
      'Every enquiry becomes a lead and an enquiry record with a number, a holder and a status.',
      'Sales reply by the channel the client chose, calls go out from the shared line.',
      'Staff learn each role in the academy; Admins see every sensitive change in the audit log.'
    ] },
    { kind: 'points', title: 'Roadmap', points: [
      'Proposals, statements of work, e-sign, payments, invoices and a client portal.',
      'Apps for iOS and Android for clients.',
      'Content and programmatic search, reviews, campaigns and referral partners.',
      'Crypto payments behind a compliance check, guides and KPIs.'
    ], note: 'From docs/handoff/BUILD_PLAN.md, releases R2, R2a, R3 and R4.' },
    { kind: 'text', title: 'The ask', body: 'The amount, its use and the terms are to confirm with the owner before this deck is shared.' },
    { kind: 'updates', title: 'Latest updates', count: 3 }
  ]
};
