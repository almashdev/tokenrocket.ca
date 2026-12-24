import type { Faq } from '../../lib/site-types.ts';
import type { Tool } from './plan.ts';

/** What each tool page says: the website and the app read the same words. */
export const COPY: Record<Tool, { title: string; lead: string; method: string[]; faq: Faq[] }> = {
  'launch-readiness': {
    title: 'Is your token launch ready?',
    lead: 'Answer 15 plain questions. You get a score, the gaps in the order to fix them, and how long each one usually takes.',
    method: [
      'Each question counts one, two or three points. Three points mean a launch should wait for it: a working product, legal review, the legal entity, a final supply, an outside audit and shared admin keys. "Yes" earns all the points, "Partly" earns half and "No" earns none. The score is your share of all the points.',
      'Gaps are listed with the heaviest first, then the longest. The weeks are our own planning estimates for a small team. They are not measured averages, and your audit firm or lawyer will give you the real ones.'
    ],
    faq: [
      { q: 'What does the score mean?', a: 'How much of the usual preparation is in place. It says nothing about how a token will do. A high score with one open audit is still a reason to wait.' },
      { q: 'Do you keep my answers?', a: 'Not from this page. Your answers sit in the address of the result, so anyone you send that address to can see them. We receive them only if you choose to send us the plan.' },
      { q: 'Is this legal or security advice?', a: 'No. It is a checklist for planning. Ask a lawyer about the token and an audit firm about the contract.' }
    ]
  },
  'launch-timeline': {
    title: 'When does each launch step start?',
    lead: 'Pick a launch date and what is in scope. The steps are counted back from the launch, and you are told when the date is too close.',
    method: [
      'Every step has a fixed place before or after the launch. A full plan starts 14 weeks before the date: time for a legal review, an outside audit with a second check, a tested website and a community that already knows you. Take work out of scope and its steps go away.',
      'A step is marked late when it should have started before today. The first date that fits is today plus the longest run of steps in your scope. The lengths are our own planning estimates: an audit firm or a lawyer may need more.'
    ],
    faq: [
      { q: 'What does the calendar file do?', a: 'It holds one all-day event for each step. Open it with your calendar app to add them all. If you change the date, download a new file and remove the old events.' },
      { q: 'Can I launch sooner than the plan says?', a: 'You can, if some of the work is already done: take it out of scope and see the new dates. Skipping an audit or a legal review is not a way to save time.' },
      { q: 'How do I share the plan?', a: 'Copy the address of the page. It holds the date and the scope, so your team sees the same steps.' }
    ]
  },
  'unlock-schedule': {
    title: 'How does your token supply unlock?',
    lead: 'Enter the total supply and each group. You get the amount unlocked month by month, as a chart, a table and a CSV file.',
    method: [
      'Each group gets its percent of the supply. The part you set for the start unlocks in month 0. Nothing more unlocks during the cliff. The rest then unlocks in equal monthly parts, the first one a month after the cliff ends. With no months of unlocking, the rest comes at once when the cliff ends.',
      'Parts of a token are rounded down and made up in later months, so the last month always equals the full supply. The percents must add up to 100. This is a supply calendar only: it shows no price, no value and no return.'
    ],
    faq: [
      { q: 'What is a cliff?', a: 'The months at the beginning when a group receives nothing beyond its part at the start. A 12 month cliff means the first monthly part comes in month 13.' },
      { q: 'What split should I use?', a: 'We do not suggest one here, because it depends on your project, your contracts and your lawyer. The example only shows how to fill in the form.' },
      { q: 'Does the tool match my contract?', a: 'Only if the contract uses equal monthly parts. Some contracts unlock by the second or by block. Check the schedule against the audited code before you publish it.' }
    ]
  }
};
export const TOOLS_LEAD = 'Three free tools to plan a token launch. No sign-in and no email needed. They plan the work: none of them shows or promises a price, a listing or a return.';
