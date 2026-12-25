import type { Block, ViewDoc } from '@almash/kit/native-app/view';

// Pictures leave a form (REQ-112): the server's page has file fields, which older apps still draw. This app puts its picker there
// instead: many pictures at once, sent behind the person. Pure, so node --test runs it.
type Form = Extract<Block, { t: 'form' }>;
const nth = /^picture_\d+$/;

function one(b: Block): Block[] {
  if (b.t === 'card' || b.t === 'panel') return [{ ...b, blocks: b.blocks.flatMap(one) }];
  if (b.t !== 'form') return [b];
  const f: Form = b;
  if (f.submit.act === 'photo' && f.fields.length === 1 && f.fields[0]!.kind === 'file') return [{ t: 'custom', key: 'photo', props: { label: f.fields[0]!.label } }];
  if (!f.fields.some((x) => nth.test(x.id))) return [b];
  return [{ t: 'custom', key: 'pictures' }, { ...f, fields: f.fields.filter((x) => !nth.test(x.id)) }];
}
export const pictureForms = (d: ViewDoc): ViewDoc => ({ ...d, blocks: d.blocks.flatMap(one) });
