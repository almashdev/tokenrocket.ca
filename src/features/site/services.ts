import type { VizSection } from '@almash/kit/seo-viz';

// The service list as every page family shows it (REQ-040): one place, built from the published services, so a service added or
// switched off in the database changes each page, the count in the text and the app.
export interface ServiceRef { slug: string; title: string }
export const SERVICES_H1 = 'Web3 Marketing Services To Launch & Scale';
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const count = (n: number): string => `${WORDS[n] ?? n} service${n === 1 ? '' : 's'}`;
export const servicesLine = (s: readonly ServiceRef[]): string => `${count(s.length)}${s.length > 1 ? ', used alone or together' : ''}. Each one follows the same four steps: discovery, strategy, execution and scale.`;
export const servicesHeading = (s: readonly ServiceRef[]): string => (s.length === 1 ? 'Our service' : `All ${count(s.length).toLowerCase()}`);
export const serviceLinks = (s: readonly ServiceRef[]) => s.map((v) => ({ href: `/services/${v.slug}`, label: v.title }));
export const servicesSection = (s: readonly ServiceRef[]): VizSection => ({ id: 'services', heading: servicesHeading(s), icon: 'wrench', paras: ['One team runs all of them from one plan, so you can start with one and add another later.'], links: serviceLinks(s) });
