import { abs, breadcrumbs, graph, jsonLdScript, organization, pageMeta, website, type MetaInput, type Node, type SiteSeo, type Trail } from '@almash/kit/seo';

const ORIGIN = (process.env.APP_URL ?? 'https://tokenrocket.ca').replace(/\/$/, '');
export const SITE: SiteSeo = { origin: ORIGIN, name: 'TokenRocket', titleSuffix: ' | TokenRocket', locale: 'en-CA', defaultImage: '/og?title=Web3%20Growth%20Agency', logo: '/images/logo-tr-205.webp' };
export const ORG_DESCRIPTION = 'Web3 marketing agency for token launch planning, community growth and crypto marketing.';

export function meta(o: MetaInput) {
  const image = o.image ?? `/og?title=${encodeURIComponent(o.title.slice(0, 120))}`;
  return pageMeta(SITE, { ...o, image });
}
/** Organization and WebSite on every page, Breadcrumb on inner pages, then the page's own nodes. */
export function pageGraph(o: { path: string; trail?: Trail; profiles?: string[]; nodes?: Array<Node | null> }): string {
  const site: SiteSeo = { ...SITE, profiles: o.profiles?.length ? o.profiles : undefined };
  return jsonLdScript(graph([organization(site, { description: ORG_DESCRIPTION }), website(site), o.trail ? breadcrumbs(site, o.trail, o.path) : null, ...(o.nodes ?? [])]));
}
export function serviceNode(o: { name: string; path: string; description: string }): Node {
  const url = abs(SITE, o.path);
  return { '@type': 'Service', '@id': `${url}#service`, name: o.name, url, description: o.description, serviceType: o.name, provider: { '@id': `${ORIGIN}/#organization` }, areaServed: 'Worldwide' };
}
export const PRIVATE_PATHS = ['/staff', '/admin', '/investor', '/sign-in', '/sso', '/app', '/api/', '/internal/', '/my-request', '/unsubscribe', '/account', '/proposal', '/pay', '/review/', '/approve', '/r/', '/sign/'];
