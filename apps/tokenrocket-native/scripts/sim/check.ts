// What nobody can do by hand on the build Mac, done from inside the app. Only index.tsx of this folder starts it, so only a build
// for the Simulator has it. look.mjs says what to do on the demo stack (/__do?what=), the app asks for it and answers (/__did):
//   type     put the cursor in the lowest field of the page on top, write in it, and say where the keyboard and the field are
//   chat     the same in the live chat with a question, sent as its Send button does; answers once the reply is there, the keyboard still up
//   words    what stands in the fields of the page on top
//   hide     put the keyboard away
//   upload   send one photo through the app's own queue
import { File, Paths } from 'expo-file-system';
import { Keyboard, type HostInstance } from 'react-native';

type Field = HostInstance & { focus(): void };
type Box = { y: number; h: number };
const DEMO = 'http://127.0.0.1:3403';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const { default: State } = require('react-native/Libraries/Components/TextInput/TextInputState') as { default: { registerInput(f: Field): void; unregisterInput(f: Field): void; currentlyFocusedInput(): Field | null } };
const { Commands } = require('react-native/Libraries/Components/TextInput/RCTSingelineTextInputNativeComponent') as { Commands: { setTextAndSelection(f: Field, events: number, text: string, start: number, end: number): void } };
const fields = new Set<Field>();
const { registerInput, unregisterInput } = State;
State.registerInput = (f) => { fields.add(f); registerInput(f); };
State.unregisterInput = (f) => { fields.delete(f); unregisterInput(f); };

const box = (f: Field) => new Promise<Box>((done) => { f.measureInWindow((_x, y, _w, h) => done({ y, h })); setTimeout(() => done({ y: -1, h: 0 }), 800); });
// The pages under the one on top stay mounted, and a long list goes on adding its rows: a field belongs to the page whose route it hangs on.
type Fiber = { return: Fiber | null; alternate: Fiber | null; memoizedProps: Record<string, unknown> | null };
function above<T>(f: Field, find: (p: Record<string, unknown>) => T | undefined): T | undefined {
  for (let n = (f as unknown as { __internalInstanceHandle?: Fiber }).__internalInstanceHandle ?? null; n; n = n.return) for (const x of [n, n.alternate]) { const got = x?.memoizedProps ? find(x.memoizedProps) : undefined; if (got !== undefined) return got; }
  return undefined;
}
const routeOf = (f: Field) => above(f, (p) => (p.route as { key?: string } | undefined)?.key);
async function type(words = 'Typed on the Simulator') {
  const { navRef } = require('../../src/nav') as typeof import('../../src/nav');
  const top = navRef.getCurrentRoute()?.key;
  const own = [...fields].filter((f) => routeOf(f) === top), at = await Promise.all(own.map(async (f) => ({ f, ...await box(f) })));
  const low = at.filter((a) => a.h > 0).sort((a, b) => b.y - a.y)[0];
  if (!low) return { fields: own.length, all: fields.size };
  low.f.focus();
  await wait(1500);
  Commands.setTextAndSelection(low.f, 0, words, words.length, words.length);
  // words set from inside reach the box but not the page: it is told as the keys would tell it, or its button stays grey
  above(low.f, (p) => p.onChangeText as ((t: string) => void) | undefined)?.(words);
  // the row of suggested words makes the keyboard higher once there is text, and the page moves up again after it
  let b = low as Box, keyboard = 0;
  for (let i = 0; i < 6; i++) { await wait(500); b = await box(low.f); keyboard = Math.round(Keyboard.metrics()?.screenY ?? 0); if (i > 1 && b.h > 0 && keyboard && b.y + b.h <= keyboard) break; }
  return { f: low.f, fields: own.length, focused: State.currentlyFocusedInput() === low.f, top: b.h > 0 ? Math.round(b.y) : null, bottom: Math.round(b.y + b.h), keyboard };
}
type Talk = { text: string; typing: boolean; busy: boolean; msgs: { sender: string }[]; send: () => void };
async function chat() {
  const { f, ...was } = await type('What services do you have?');
  if (!f) return was;
  const talk = () => { const all: Talk[] = []; above(f, (p) => { const t = p.chat as Talk | undefined; if (t?.send && t.msgs) all.push(t); return undefined; }); return all; };
  const ready = talk().find((t) => t.text.trim());
  if (!ready) return { ...was, answers: 0, why: 'the chat did not get the words' };
  ready.send();
  const answers = () => Math.max(0, ...talk().map((t) => t.msgs.filter((m) => m.sender !== 'visitor').length * (t.msgs.some((m) => m.sender === 'visitor') ? 1 : 0)));
  for (let i = 0; i < 50 && !answers(); i++) await wait(500);
  await wait(2000);
  const b = await box(f);
  return { ...was, answers: answers(), top: Math.round(b.y), bottom: Math.round(b.y + b.h), keyboard: Math.round(Keyboard.metrics()?.screenY ?? 0) };
}
async function words() {
  const { navRef } = require('../../src/nav') as typeof import('../../src/nav');
  const top = navRef.getCurrentRoute()?.key;
  return { page: navRef.getCurrentRoute()?.name, words: [...fields].filter((f) => routeOf(f) === top).map((f) => above(f, (p) => (typeof p.value === 'string' ? p.value : undefined)) ?? '').filter(Boolean) };
}
async function upload() {
  const { uploads } = require('../../src/uploads') as typeof import('../../src/uploads');
  const to = new File(Paths.cache, 'sim-photo.png');
  if (to.exists) to.delete();
  const f = await File.downloadFileAsync(`${DEMO}/__photo`, to);
  return { queued: uploads.add({ group: 'bug:simulator', file: { uri: f.uri, type: 'image/png', size: f.size ?? 1, name: 'photo.png' }, name: 'photo.png', sender: 'picture', args: {}, shrink: false, limit: { bytes: 5 * 1024 * 1024 } }) !== null };
}
export async function startSimCheck(): Promise<void> {
  for (;;) {
    await wait(500);
    try {
      const { what } = await (await fetch(`${DEMO}/__do`)).json() as { what: string | null };
      if (!what) continue;
      const run = async (): Promise<object> => { if (what === 'type') { const { f: _f, ...said } = await type() as Awaited<ReturnType<typeof type>> & { f?: Field }; return said; } if (what === 'chat') return chat(); if (what === 'upload') return upload(); if (what === 'words') return words(); Keyboard.dismiss(); return { hidden: true }; };
      const said = await run().catch((e: unknown) => ({ failed: String(e) }));
      await fetch(`${DEMO}/__did`, { method: 'POST', body: JSON.stringify({ what, ...said }) });
    } catch { /* the demo stack is starting */ }
  }
}
