import 'server-only';
import { MAX_VOICE_BYTES, VOICE_DAILY_CAP, appVoice } from '@almash/kit/dictation';
import { rpc } from '@/lib/db/repo';

// "Speak instead of typing" and "Fill by voice" in the phone app, for clients and the team: the recording becomes words and is thrown away.
const CLIENT_CLIPS = 20;
/** The posted form, read only up to `max` bytes; null when it is larger or not a form. */
async function smallForm(req: Request, max: number): Promise<FormData | null> {
  const type = req.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data;/i.test(type) || !req.body || Number(req.headers.get('content-length') ?? 0) > max) return null;
  let n = 0;
  const cap = new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, c) { n += chunk.byteLength; if (n > max) c.error(new RangeError('too big')); else c.enqueue(chunk); } });
  return new Response(req.body.pipeThrough(cap), { headers: { 'content-type': type } }).formData().catch(() => null);
}
export async function mobileVoice(req: Request, who: string | null, staff: boolean): Promise<{ status: number; body: unknown }> {
  // read only for a person who is signed in
  const form = who && req.method === 'POST' ? await smallForm(req, MAX_VOICE_BYTES + 64 * 1024) : null;
  if (who && req.method === 'POST' && !form) return { status: 413, body: { ok: false, code: 'bad_request', error: 'The recording must be under 10 MB.' } };
  const clip = form ? new Request(req.url, { method: 'POST', body: form }) : req;
  return appVoice(clip, { who, env: process.env, within: (id) => rpc<boolean>('rate_check', { p_key: `voice:${id}`, p_max: staff ? VOICE_DAILY_CAP : CLIENT_CLIPS, p_window: '1 day' }).catch(() => false) });
}
