#!/usr/bin/env node
// Opens the main screens of every role in the real app on one Simulator, and keeps a picture of each and a video of the tour.
// Called by .github/workflows/simulator-look.yml, with the demo stack of demo.ts already up on this Mac:
//   node look.mjs --kind duo|iphone|ipad --app <App.app> --demo http://127.0.0.1:3403 --out <folder> [--only client,admin]
// duoctl (DUOCTL) folds and turns the iPhone Duo Simulator; Apple's simctl cannot. The run fails when the app stopped or reported an
// error, a fold was refused, a picture is missing, the keyboard lay over a field or a photo did not reach the site.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const [kind, app, demo, out] = ['kind', 'app', 'demo', 'out'].map((n) => arg(n)); const only = arg('only', '').split(',').filter(Boolean);
if (!kind || !app || !demo || !out) { console.error('usage: see the top of this file'); process.exit(2); }
mkdirSync(out, { recursive: true });
const BUNDLE = 'ca.tokenrocket.app'; const SCHEME = 'tokenrocket';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, { encoding: 'utf8', timeout: 180_000, stdio: ['ignore', 'pipe', 'pipe'], ...o });
const sim = (...a) => sh('xcrun', ['simctl', ...a]);
const faults = []; const pictures = [];
const fault = (m) => { faults.push(m); console.log(`::error::${kind}: ${m}`); };

/** The newest Simulator of this kind on the Mac, made when there is none. */
function device() {
  const want = { duo: /iPhone-Duo$/, iphone: /iPhone-\d+$/, ipad: /iPad-Pro-13-inch/ }[kind];
  const newest = (a, b) => b.localeCompare(a, 'en', { numeric: true });
  const found = Object.entries(JSON.parse(sim('list', 'devices', 'available', '-j')).devices).flatMap(([rt, ds]) => ds.map((d) => ({ ...d, rt }))).filter((d) => want.test(d.deviceTypeIdentifier)).sort((a, b) => newest(a.rt, b.rt) || newest(a.deviceTypeIdentifier, b.deviceTypeIdentifier))[0];
  if (found) return found.udid;
  const rt = JSON.parse(sim('list', 'runtimes', '-j')).runtimes.filter((r) => r.isAvailable && r.platform === 'iOS').sort((a, b) => newest(a.version, b.version))[0];
  const type = JSON.parse(sim('list', 'devicetypes', '-j')).devicetypes.map((t) => t.identifier).filter((t) => want.test(t)).sort(newest)[0];
  if (!rt || !type) throw new Error(`this Mac has no ${kind} Simulator (the iPhone Duo needs Xcode 27.1, runner xcode-27)`);
  return sim('create', `look-${kind}`, type, rt.identifier).trim();
}
const id = device(); const duo = (...a) => sh('python3', [process.env.DUOCTL, '-d', id, ...a.map(String)]);
const running = () => (spawnSync('xcrun', ['simctl', 'spawn', id, 'launchctl', 'list'], { encoding: 'utf8', timeout: 60_000 }).stdout ?? '').includes(BUNDLE);
async function picture(name) {
  const file = join(out, `${name}.png`);
  try {
    if (kind === 'duo') duo('screenshot', file); else sim('io', id, 'screenshot', file);
    pictures.push(name); if (!running()) { fault(`the app was not running at ${name}`); sim('launch', id, BUNDLE); await sleep(8000); }
    // a page that did not open is a picture like any other: the app says so itself
    for (const e of await (await fetch(`${demo}/__errors`)).json()) fault(`the app reported at ${name}: ${e}`);
  } catch (e) { fault(`no picture of ${name}: ${String(e.stderr || e.message).trim().slice(0, 300)}`); }
}
/** A video of the screen that `simctl` sees: on the iPhone Duo that is the inner one, so it is only made while it is open. */
async function filmed(name, run) {
  const p = spawn('xcrun', ['simctl', 'io', id, 'recordVideo', '--codec', 'h264', '--force', join(out, `${name}.mp4`)], { stdio: 'ignore' });
  const gone = new Promise((r) => p.once('exit', r)); await sleep(2000);
  try { await run(); } finally { p.kill('SIGINT'); await Promise.race([gone, sleep(20_000)]); }
}
const people = await (await fetch(`${demo}/__people`)).json();
sim('boot', id); sh('xcrun', ['simctl', 'bootstatus', id, '-b'], { timeout: 900_000 });
for (let i = 0; i < 40 && Number(sh('sysctl', ['-n', 'vm.loadavg']).match(/[\d.]+/)[0]) > 20; i++) await sleep(15_000); // a first start keeps a small Mac busy
sim('install', id, app);
// without this the first link shows "Open in TokenRocket?" over every picture
spawnSync('xcrun', ['simctl', 'spawn', id, 'defaults', 'write', 'com.apple.launchservices.schemeapproval', `com.apple.CoreSimulator.CoreSimulatorBridge-->${SCHEME}`, BUNDLE]);
sim('status_bar', id, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100');

/** Signs one made-up person in, then opens the home tab and their main screens. */
async function tour(who, shape) {
  const go = await fetch(`${demo}/__person?who=${who}`); if (!go.ok) { fault(`no demo person ${who}`); return; }
  sim('launch', '--terminate-running-process', id, BUNDLE); await sleep(9000); await picture(`${who}-${shape}-home`);
  for (const p of people[who]) { sim('openurl', id, `${SCHEME}://${p}`); await sleep(4500); await picture(`${who}-${shape}-${p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'one').replace(/[^a-z0-9]+/gi, '_')}`); }
  // the client has a payment that confirms: behind another app the Dynamic Island shows it
  if (who === 'client' && kind !== 'ipad') { sim('launch', id, 'com.apple.Preferences'); await sleep(4000); await picture(`${who}-${shape}-island`); }
}
const who = Object.keys(people).filter((w) => !only.length || only.includes(w)); // `checks` in --only: typing, no signal, a photo
const step = async (name, run) => { try { await run(); } catch (e) { fault(`${name}: ${String(e.stderr || e.message).trim().slice(0, 300)}`); } };
for (const w of who) {
  if (kind !== 'duo') { await step(w, () => filmed(`${w}-video`, () => tour(w, 'tall'))); continue; }
  await step(`${w} folded`, async () => { duo('close'); await sleep(2000); await tour(w, 'folded'); });
  await step(`${w} opened with the last screen up`, async () => { duo('open', '--duration', 1); await sleep(2500); await picture(`${w}-opened-same-screen`); });
  await step(`${w} open`, () => filmed(`${w}-video`, async () => { duo('rotate', 'landscape'); await sleep(1500); await tour(w, 'open'); duo('rotate', 'portrait'); await sleep(2000); await picture(`${w}-turned-same-screen`); duo('rotate', 'landscape'); }));
}
/** Has the app do something itself (check.ts), and gives its answer. */
async function ask(what, seconds = 20) {
  await fetch(`${demo}/__do?what=${what}`);
  for (let i = 0; i < seconds * 2; i++) { await sleep(500); const { said } = await (await fetch(`${demo}/__said`)).json(); if (said) return said; }
  throw new Error(`the app did not answer to ${what}`);
}
const signIn = async (who) => { await fetch(`${demo}/__person?who=${who}`); sim('launch', '--terminate-running-process', id, BUNDLE); await sleep(9000); };
/** The lowest field of a long form, the chat and a box of several lines low on a page, with the keyboard up. */
async function typing(shape) {
  for (const [who, page] of [['visitor', 'contact'], ['visitor', 'chat'], ['admin', 'admin/settings'], ['delivery', people.delivery.find((p) => /^staff\/projects\/./.test(p))]]) await step(`typing in ${page} ${shape}`, async () => {
    await signIn(who); await ask('mark'); sim('openurl', id, `${SCHEME}://${page}`); await sleep(5000);
    const s = await ask('type'); await picture(`typing-${shape}-${page.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, 'one').replaceAll('/', '_')}`); console.log(`typing ${shape} ${page}`, JSON.stringify(s));
    if (typeof s.top !== 'number' || !s.focused) fault(`no field to type in on ${page} ${shape}: ${JSON.stringify(s)}`);
    else if (!s.keyboard) fault(`no keyboard on ${page} ${shape}`);
    else if (s.top < 0) fault(`the field of ${page} ${shape} is above the screen: ${s.top}`);
    else if (s.bottom > s.keyboard) fault(`the keyboard covers the field of ${page} ${shape}: field ends at ${s.bottom}, keyboard starts at ${s.keyboard}`);
  });
}
/** Pages opened before, opened again in a fresh start with the site switched off. The app cannot be asked what it shows: these pictures are looked at by eye. */
async function noSignal(shape) {
  for (const [who, pages] of [['visitor', ['services', 'how-we-work', 'faq']], ['client', people.client.slice(0, 4)]]) await step(`no signal ${who} ${shape}`, async () => {
    const open = async (p) => { sim('openurl', id, `${SCHEME}://${p}`); await sleep(5000); };
    await signIn(who); for (const p of pages) await open(p);
    await fetch(`${demo}/__off`);
    try { sim('launch', '--terminate-running-process', id, BUNDLE); await sleep(12_000); await picture(`nosignal-${shape}-${who}-home`); for (const [i, p] of pages.entries()) { await open(p); await picture(`nosignal-${shape}-${who}-${i}`); } } finally { await fetch(`${demo}/__on`); }
  });
}
if (!only.length || only.includes('checks')) {
  if (kind === 'duo') {
    await step('folded', async () => { duo('close'); await sleep(2000); }); await typing('folded');
    await step('open tall', async () => { duo('open', '--duration', 1); duo('rotate', 'portrait'); await sleep(2500); }); await typing('opentall');
    for (const w of Object.keys(people)) await step(`${w} open tall and half open`, async () => {
      await signIn(w); for (const p of people[w].slice(0, 3)) { sim('openurl', id, `${SCHEME}://${p}`); await sleep(4500); const n = p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'one').replace(/[^a-z0-9]+/gi, '_'); await picture(`${w}-opentall-${n}`); duo('half', '--duration', 1); await sleep(2000); await picture(`${w}-half-${n}`); duo('open', '--duration', 1); await sleep(1500); }
    });
    await step('open wide', async () => { duo('rotate', 'landscape'); await sleep(2000); });
  }
  const shape = kind === 'duo' ? 'openwide' : 'tall';
  await typing(shape); await noSignal(shape);
  await step('photo', async () => {
    await signIn('sales'); sim('openurl', id, `${SCHEME}://staff/bug-reports`); await sleep(5000); const s = await ask('upload', 40); await sleep(1500); await picture(`photo-${shape}-sent`);
    let there = 0; for (let i = 0; i < 40 && !there; i++) { there = (await (await fetch(`${demo}/__arrived`)).json()).arrived; await sleep(1000); }
    if (there) console.log('photo: the site has every byte'); else fault(`the photo did not reach the site: ${JSON.stringify(s)}`);
  });
}
await step('dark', async () => { sim('ui', id, 'appearance', 'dark'); for (const w of who) await tour(w, 'dark'); });
writeFileSync(join(out, 'result.json'), JSON.stringify({ kind, pictures, faults }, null, 1));
console.log(`${pictures.length} pictures, ${faults.length} faults`); process.exit(faults.length ? 1 : 0);
