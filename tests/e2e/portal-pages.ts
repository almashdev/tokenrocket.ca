// Every page of the staff portal and the investor portal, read from the app directory, so a new page cannot be left out of
// the crawl: a page that is not on the menu, or whose [id] has no example below, stops the run with its name.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pagesFor, type Role } from '../../src/features/portal/menu.ts';
import { STAFF_ID } from './stack.ts';

export const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const APP = join(import.meta.dirname, '../../src/app');
const pages = (d: string): string[] => readdirSync(join(APP, d), { withFileTypes: true }).flatMap((f) => f.isDirectory() ? pages(`${d}/${f.name}`) : f.name === 'page.tsx' ? [`/${d}`.replace(/\/\([^)]+\)/g, '')] : []);

/** One of everything a detail page shows, made through the same door the portal uses. The Admin must have signed in once. */
export function seedPortal(): void {
  const adm = STAFF_ID.admin!, door = (call: string, name: string, p: string) => `select app.door('${adm}', 'aal2', '${call}', '${name}', ${p})`;
  if (sql(`select count(*) from app.enquiry where number = 'TR-9701'`) !== '0') return;
  sql(`
    insert into app.lead (id, form, name, email, project_name, owner_id) values ('00000000-0000-4000-8000-00000000c001', 'contact', 'Crawl Example', 'crawl@example.test', 'A project with a longer name than most', '${adm}');
    insert into app.enquiry (id, number, lead_id, project_name, token_hash, assignee_id) values ('00000000-0000-4000-8000-00000000c002', 'TR-9701', '00000000-0000-4000-8000-00000000c001', 'A project with a longer name than most', '${'c'.repeat(64)}', '${adm}');
    ${door('staff_do', 'proposal_save', `'{"enquiry_id":"00000000-0000-4000-8000-00000000c002","lines":[{"name":"Launch strategy","amount":"8000"}],"milestones":[{"title":"Strategy and first plan","week":1}]}'`)};
    ${door('staff_do', 'proposal_send', `jsonb_build_object('id', (select id from app.proposal where enquiry_id = '00000000-0000-4000-8000-00000000c002'), 'token', 'tokentokentokentokencr01', 'token_sha256', '${'d'.repeat(64)}')`)};
    select app.proposal_accept('${'d'.repeat(64)}', '{"terms":true}');
    insert into app.project_message (project_id, author, body) select id, 'client', 'When does the first milestone start? We are ready on our side.' from app.project where enquiry_id = '00000000-0000-4000-8000-00000000c002';
    ${door('staff_do', 'task_add', `'{"title":"Send the crawl client a plan","priority":1,"due":"2026-01-02"}'`)};
    ${door('staff_do', 'bug_report', `'{"happened":"The crawl example report: a list stayed empty after a claim.","severity":"cosmetic","page_path":"/staff/leads"}'`)};
    ${door('admin_do', 'company_document_add', `'{"title":"Crawl example document","file_path":"company-documents/00000000-0000-4000-8000-00000000c00d.pdf","bytes":120,"sha256":"${'e'.repeat(64)}"}'`)};
    insert into app.crypto_transfer (chain, asset_code, tx_hash, to_address, amount_units, status, match, at) values ('bitcoin', 'btc-bitcoin', '${'a7'.repeat(32)}', 'bc1qexampleexampleexampleexampleexampleex', 1000, 'confirmed', 'none', now());
    insert into app.case_study (project_id, title, challenge, work) select id, 'A case study for the crawl', 'The team had a product and no community.', 'We ran a weekly plan with the team.' from app.project where enquiry_id = '00000000-0000-4000-8000-00000000c002';
    ${door('staff_do', 'page_save', `'{"handle":"crawl-example","name":"Crawl Example","headline":"A page for the crawl","items":["community-growth"]}'`)};
    insert into app.sign_doc (title, desk, file_key, file_sha256, bytes, pages, status, withdrawn_at, files_gone_at) values ('A crawl document to sign with a longer title', 'sales', 'sign/2026/12/00000000-0000-4000-8000-00000000c00e.pdf', '${'f'.repeat(64)}', 100, 1, 'withdrawn', now(), now());   -- its editor and signed page: to-sign.spec.ts
    insert into app.investor (id, name, email) values ('00000000-0000-4000-8000-00000000c009', 'Ivy Example', 'ivy@example.test')`);
}
/** An address that signs the example investor in once. */
export function investorLink(): string {
  const token = createHash('sha256').update(String(Math.random())).digest('base64url');
  sql(`insert into app.investor_link (token_sha256, investor_id, expires_at) values ('${createHash('sha256').update(token).digest('hex')}', '00000000-0000-4000-8000-00000000c009', now() + interval '10 minutes')`);
  return `/investor/in/${token}`;
}

const project = `select id from app.project where enquiry_id = '00000000-0000-4000-8000-00000000c002'`;
const EXAMPLE: Record<string, (role: Role) => string> = {
  '/staff/leads/[id]': () => '00000000-0000-4000-8000-00000000c001', '/staff/proposals/[id]': () => '00000000-0000-4000-8000-00000000c002', '/staff/projects/[id]': () => sql(project), '/staff/projects/[id]/reports': () => sql(project), '/staff/projects/[id]/fix': () => sql(project), '/admin/clients/[id]/join': () => sql(`select client_id from app.project where id = (${project})`),
  '/staff/to-sign/[id]': () => sql(`select id from app.sign_doc where title like 'A crawl document%' limit 1`),
  '/staff/case-studies/[id]': () => sql(`select id from app.case_study where project_id = (${project})`),
  '/staff/bug-reports/[id]': () => sql(`select id from app.bug_report where happened like 'The crawl example report%' limit 1`), '/admin/bug-reports/[id]': () => sql(`select id from app.bug_report where happened like 'The crawl example report%' limit 1`),
  '/admin/company-documents/[id]': () => sql(`select id from app.company_document where title = 'Crawl example document' limit 1`), '/staff/academy/[slug]': (role) => sql(`select slug from app.academy_section s where app.learn_section_status('${STAFF_ID[role]}', s.id) <> 'locked' order by slug limit 1`)
};
/** A detail page belongs to the page it hangs from; these hang from another one, or are for one role (the example is an Admin's own). */
const PARENT: Record<string, string> = { '/staff/proposals/[id]': '/staff/enquiries', '/staff/projects/[id]/reports': '/staff/projects', '/staff/projects/[id]/fix': '/staff/projects', '/admin/clients/[id]/join': '/admin/clients', '/staff/bug-reports/[id]': '/admin/bug-reports' };

/** Every address `role` may open: its menu, and each detail page under it with a real example. */
export function portalPages(role: Role): string[] {
  const menu = pagesFor(role).map((i) => i.href), all = [...pages('staff'), ...pages('admin')];
  const everyone = new Set((['admin', 'sales', 'delivery', 'finance'] as Role[]).flatMap((r) => pagesFor(r).map((i) => i.href)));
  const lost = all.filter((p) => p.includes('[') ? !EXAMPLE[p] : !everyone.has(p));
  if (lost.length) throw new Error(`not in the crawl: ${lost.join(', ')}. Add the page to menu.ts, or an example to portal-pages.ts.`);
  return [...menu, ...all.filter((p) => p.includes('[') && menu.includes(PARENT[p] ?? p.replace(/\/\[[^/]+$/, ''))).map((p) => p.replace(/\[[^\]]+\]/, EXAMPLE[p]!(role)))];
}
export const investorPages = (): string[] => pages('investor').filter((p) => p !== '/investor/sign-in');
