// The day of made-up people for the widget check on a Simulator (almashdev/almash scripts/native-widgets.mjs, called by
// .github/workflows/app-shots.yml): the build of the app looks at this Mac, and the words are the site's own (glance-build.ts).
import { createServer } from 'node:http';
import { clientView, staffView } from '../../../../src/server/mobile-views/glance-build.ts';
import { needsFor } from '../../../../src/features/portal/needs.ts';

const P = '00000000-0000-4000-8000-0000000000b1';
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const client = (paying) => ({ paying, invoices: [{ number: 'TR-1204-3', project_id: P, due_on: inDays(6), late: false }], answers: [{ number: 'TR-1204', project_id: P }], to_sign: [], proposals: [], next: { due_on: inDays(9), project_id: P, number: 'TR-1204' }, projects: 1 });
const staff = (role) => staffView(needsFor(role, { today: inDays(0), waiting: { leads: [{ late: true }, { late: false }], messages: [{ late: false }] }, tasks: [{ priority: 1, due: null }], late_milestones: 1, money: null }), Date.now());
const DAYS = {
  confirming: () => ['client', clientView(client([{ id: '00000000-0000-4000-8000-0000000000c1', invoice: 'TR-1204-2', project_id: P, seen_at: ago(3), expires_at: ago(-17) }]), Date.now())],
  held: () => ['client', clientView(client([{ id: '00000000-0000-4000-8000-0000000000c2', invoice: 'TR-1204-2', project_id: P, seen_at: null, expires_at: ago(-18) }]), Date.now())],
  waiting: () => ['client', clientView(client([]), Date.now())],
  sales: () => ['staff', staff('sales')]
};
export const signIn = `account/verify?t=${'w'.repeat(43)}`;
export const people = [
  { who: 'confirming', home: 'Confirming|Payment TR-1204-2|Pay invoice TR-1204-3', live: 'Payment confirming|TR-1204-2' },
  { who: 'held', home: 'Rate held|Payment TR-1204-2', live: 'Send your payment|TR-1204-2' },
  { who: 'waiting', home: 'things wait for you|Pay invoice TR-1204-3', live: null },
  { who: 'sales', home: 'things wait for you|leads wait for a first reply', live: null }
];
export const menu = 'My projects|Updates|Client guide|Start a project';

export async function serve(port) {
  let who = 'confirming';
  const answer = (path) => {
    const [role, view] = DAYS[who]();
    if (path === '/session') return { roles: role === 'staff' ? ['staff', who] : ['client'] };
    if (path === '/glance/phone') return { view, showing: null, seen: [] };
    if (path === '/auth/exchange') return { token: `demo.${'t'.repeat(60)}`, expires_in_days: 30 };
    if (path === '/meta') return { version: 1, min_build: 1, site: 'https://tokenrocket.ca', help: '', privacy: '', terms: '' };
    if (path.startsWith('/v/')) return { title: 'Your projects', path: path.slice(2), blocks: [{ t: 'quiet', text: 'The widget check.' }] };
    return {};
  };
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname.replace(/^\/api\/m\/v1/, '');
    let body = ''; req.on('data', (d) => { body += d; }).on('end', () => {
      if (path === '/api/client-error') console.log(`the app reports: ${body.slice(0, 600)}`);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, data: answer(path) }));
    });
  });
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  return { show(next) { who = next; }, close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}
