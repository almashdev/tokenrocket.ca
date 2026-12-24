// REQ-033: the playbooks, long guides for crypto project teams at /playbooks (not /guide, which is the client guide to working with us).
// The text lives here as typed data. `[[source-id]]` in the text becomes a link to that source; the full list is at the foot of the page.
export interface Source { publisher: string; title: string; url: string; dated: string | null; read: string }
export interface PlaybookTable { head: string[]; rows: string[][] }
export interface PlaybookSection { id: string; heading: string; md: string; table?: PlaybookTable }
export interface Playbook {
  slug: string; label: string; title: string; h1: string; description: string; topic: 'Plan' | 'Community' | 'Campaigns' | 'Rules'
  lead: string; facts: Array<[string, string]>; sections: PlaybookSection[]; faq: Array<{ q: string; a: string }>
  sources: string[]; services: string[]; tools: string[]; coins: string[]; next: string[]
}
/** The day a playbook was first published, the day its content last changed, and the fingerprint of the content on that day. */
export interface PlaybookDate { published: string; updated: string; hash: string }
