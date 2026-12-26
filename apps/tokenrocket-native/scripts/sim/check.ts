// What nobody can do by hand on the build Mac, done from inside the app. Only index.tsx of this folder starts it, so only a build
// for the Simulator has it. look.mjs says what to do on the demo stack (/__do?what=), the app asks for it and answers (/__did):
//   mark     remember the fields that are there now: those of the pages under the one that opens next
//   type     put the cursor in the lowest field of the page, write in it, and say where the keyboard and the field are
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
let before = new Set<Field>();
const { registerInput, unregisterInput } = State;
State.registerInput = (f) => { fields.add(f); registerInput(f); };
State.unregisterInput = (f) => { fields.delete(f); unregisterInput(f); };

const box = (f: Field) => new Promise<Box>((done) => { f.measureInWindow((_x, y, _w, h) => done({ y, h })); setTimeout(() => done({ y: -1, h: 0 }), 800); });
async function type() {
  const own = [...fields].filter((f) => !before.has(f)), at = await Promise.all(own.map(async (f) => ({ f, ...await box(f) })));
  const low = at.filter((a) => a.h > 0).sort((a, b) => b.y - a.y)[0];
  if (!low) return { fields: own.length };
  low.f.focus();
  await wait(1500);
  Commands.setTextAndSelection(low.f, 0, 'Typed on the Simulator', 22, 22);
  await wait(1000);
  const { y, h } = await box(low.f);
  return { fields: own.length, focused: State.currentlyFocusedInput() === low.f, top: h > 0 ? Math.round(y) : null, bottom: Math.round(y + h), keyboard: Math.round(Keyboard.metrics()?.screenY ?? 0) };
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
      const said = await (what === 'type' ? type() : what === 'upload' ? upload() : (Keyboard.dismiss(), before = new Set(fields), Promise.resolve({ marked: fields.size }))).catch((e: unknown) => ({ failed: String(e) }));
      await fetch(`${DEMO}/__did`, { method: 'POST', body: JSON.stringify({ what, ...said }) });
    } catch { /* the demo stack is starting */ }
  }
}
