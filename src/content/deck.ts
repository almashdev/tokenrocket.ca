import type { Deck } from '@almash/kit/learn';

// The investor deck's slides (kit learn). Every figure names its source in words a reader can check; what has no real,
// sourced number yet says "to confirm". No internal file names, and nothing about prices, listings or returns.
export const deck: Deck = {
  business: 'TokenRocket',
  title: 'TokenRocket: investor deck',
  asOf: '2026-12-24',
  slides: [
    { kind: 'title', title: 'TokenRocket', subtitle: 'Launch and growth services for Web3 projects. No fluff. No guesswork.' },
    { kind: 'points', title: 'The problem', points: [
      'Web3 teams have to plan tokenomics, build a community and run campaigns at the same time as they build.',
      'Many agencies sell vanity metrics and promises about prices and listings.',
      'Clients rarely see where a result came from.'
    ] },
    { kind: 'points', title: 'Our answer', points: [
      'One team for launch strategy, community growth, KOL distribution, quest campaigns, marketing and retention.',
      'Four steps: discovery, strategy, execution, scale.',
      'Plain claims only: we never promise token prices, listings or returns.'
    ] },
    { kind: 'points', title: 'The product today', points: [
      'A client can send an enquiry, accept a proposal, sign it, pay in crypto and follow the project, all in one account.',
      'Each live project gets a weekly results report. Every figure in it names its source.',
      'Case studies are published only after the client reads and approves the text.',
      'Staff work in one portal: leads, live chat, proposals, projects, payments and approvals.',
      'The same account and portals work in the phone app.'
    ] },
    { kind: 'figures', title: 'What we offer', figures: [
      { label: 'Services on the site', value: '6', source: 'Services page' },
      { label: 'Steps in our process', value: '4', source: 'Home page' }
    ] },
    { kind: 'points', title: 'Revenue model', points: [
      'Clients pay for the services we deliver, on a proposal and statement of work they sign.',
      'A deposit starts the work. The balance is due on delivery.',
      'Prices, margins and average project size: to confirm.'
    ] },
    { kind: 'figures', title: 'Traction', figures: [
      { label: 'Projects delivered', value: 'to confirm', source: 'staff portal, once live' },
      { label: 'Enquiries received', value: 'to confirm', source: 'staff portal, once live' }
    ], note: 'We show a number here only when it has a source.' },
    { kind: 'points', title: 'Operations', points: [
      'Every enquiry becomes a lead with a number, an owner and a status.',
      'Clients and leads are answered by email, live chat and in their account.',
      'Staff learn each role in the academy; Admins see every sensitive change in the audit log.'
    ] },
    { kind: 'points', title: 'What is next', points: [
      'Open the site to the public on its own domain.',
      'Put the phone app in the App Store and Google Play.',
      'Publish the first case studies and reviews from real clients.'
    ] },
    { kind: 'text', title: 'The ask', body: 'The amount, its use and the terms: to confirm.' },
    { kind: 'updates', title: 'Latest updates', count: 3 }
  ]
};
