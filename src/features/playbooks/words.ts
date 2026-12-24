// The few sentences the website and the app both show around the playbooks.
export const LIBRARY_LEAD = 'Long, practical guides for teams that plan a token launch or run a crypto community. Each one is written to be used: checklists, tables and the numbers to watch, with a link to every source and the day we read it.';
export const DISCLAIMER = 'These playbooks are general information about planning and marketing. They are not legal, financial or investment advice, and they make no statement about the price, listing or return of any token.';
export const longDay = (iso: string): string => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
