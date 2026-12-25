// The stack the browser tests run against: a fresh database from the migrations, the kit's fake hub, the built
// standalone server with fixtures for outside services, and a small control address the specs use to pick which staff
// role the fake hub signs in. Returns the teardown.
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { FakeHub } from '@almash/kit/src/sso/fake-hub.ts';

export const CONTROL_PORT = Number(process.env.E2E_CONTROL_PORT ?? 3995);
export const STAFF_ID: Record<string, string> = { admin: '00000000-0000-4000-8000-0000000000e1', sales: '00000000-0000-4000-8000-0000000000e2', delivery: '00000000-0000-4000-8000-0000000000e3', finance: '00000000-0000-4000-8000-0000000000e4' };
const HUB_ROLE: Record<string, string> = { admin: 'admin', sales: 'sales', delivery: 'service', finance: 'finance' };

export default async function globalSetup(): Promise<() => Promise<void>> {
  const db = process.env.DATABASE_URL;
  if (!db) throw new Error('set DATABASE_URL (a throwaway database: it is reset)');
  const port = process.env.WEB_PORT ?? '3105', base = `http://localhost:${port}`;
  const sql = (q: string) => execFileSync('psql', [db, '-v', 'ON_ERROR_STOP=1', '-tAc', q], { encoding: 'utf8' }).trim();
  // KEEP_DB: the Simulator tour (apps/tokenrocket-native/scripts/sim/demo.ts) runs on what the tests left
  if (!process.env.KEEP_DB) execFileSync('bash', ['scripts/db-migrate.sh'], { env: { ...process.env, RESET: '1' }, stdio: 'ignore' });
  sql(`do $$ begin if not exists (select 1 from pg_roles where rolname = 'tokenrocket_app') then create role tokenrocket_app login in role service_role; end if; end $$`);
  sql(`alter role tokenrocket_app password 'e2e-app-pw'`);
  const appDb = new URL(db); appDb.username = 'tokenrocket_app'; appDb.password = 'e2e-app-pw';
  execFileSync('bash', ['scripts/prepare-standalone.sh']);

  const staff = { id: STAFF_ID.admin!, email: 'avery@example.test', name: 'Avery Admin', role: 'admin', owner: false };
  const hub = await FakeHub.create();
  const customer = { id: '00000000-0000-4000-8000-0000000000c1', email: 'nobody@example.test' };
  const hubServer = await hub.listen({ staff, customer, customerRedirects: { tokenrocket: `${base}/account/almash/callback` }, redirects: { tokenrocket: `${base}/sso/callback` } });
  // POST /role/<role> makes the next hub sign-in that role; POST /customer/<email> says whose Almash login the browser holds
  const control = createServer((req, res) => {
    const role = /^\/role\/(admin|sales|delivery|finance)$/.exec(req.url ?? '')?.[1];
    const email = /^\/customer\/([^/]+)$/.exec(req.url ?? '')?.[1];
    if (req.method === 'POST' && email) { customer.email = decodeURIComponent(email); res.writeHead(204).end(); return; }
    if (req.method !== 'POST' || !role) { res.writeHead(404).end(); return; }
    Object.assign(staff, { id: STAFF_ID[role], role: HUB_ROLE[role], name: `${role[0]!.toUpperCase()}${role.slice(1)} Tester`, email: `${role}@example.test` });
    res.writeHead(204).end();
  });
  await new Promise<void>((r) => control.listen(CONTROL_PORT, '127.0.0.1', () => r()));
  const server = spawn('node', [`${process.env.STANDALONE_DIR ?? '.next/standalone'}/server.js`], { stdio: 'ignore', env: { ...process.env, PORT: port, HOSTNAME: '127.0.0.1', NODE_ENV: 'production', APP_ENV: 'test', APP_URL: base,
    DATABASE_URL: appDb.toString(), HUB_INTERNAL_URL: hubServer.url, HUB_PUBLIC_URL: hubServer.url, SESSION_SECRET: 'e2e-session-secret-0123456789abcdef-0123456789', INTERNAL_KEY_ID: 'ci', INTERNAL_KEY_SECRET: 'ci-secret',
    HUB_KEY_ID: 'biz', HUB_KEY_SECRET: 'biz-secret', TICK_SECRET: 'tick-secret-123', EMAIL_MODE: 'fake', DATA_MODE: 'fake', RATE_SALT: 'e2e', LOCAL_FILES_DIR: `${process.env.TMPDIR ?? '/tmp'}/tokenrocket-e2e-files` } });
  const stop = async () => { server.kill('SIGTERM'); await hubServer.close(); await new Promise<void>((r) => control.close(() => r())); };
  for (let i = 0; i < 80; i++) { if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) return stop; await new Promise((r) => setTimeout(r, 500)); }
  await stop();
  throw new Error('the server did not start');
}
