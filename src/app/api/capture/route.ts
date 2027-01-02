import { after } from 'next/server';
import { captureEnquiry } from '@/server/capture';
import { kickEmail } from '@/server/email-pipeline';
import { json } from '@/server/request';
import { VIEW_ONLY, viewing } from '@/server/view-as';

export const dynamic = 'force-dynamic';
const STATUS: Record<string, number> = { rate: 429, region: 403, bot: 403, gone: 410 };
export async function POST(req: Request): Promise<Response> {
  if (await viewing()) return json({ ok: false, code: 'bad', message: VIEW_ONLY }, 403);
  const raw = await req.text();
  if (raw.length > 20_000) return json({ ok: false, code: 'bad', message: 'That is too much text. Shorten the message and try again.' }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, code: 'bad', message: 'The form could not be read. Reload the page and try again.' }, 400); }
  try {
    const r = await captureEnquiry(body, req.headers);
    if (r.ok && !r.duplicate) after(kickEmail);
    // the token goes to the visitor by email only, never back to the browser
    return json({ ok: r.ok, code: r.code, message: r.message, missing: r.missing, number: r.number }, r.ok ? 200 : STATUS[r.code ?? ''] ?? 422);
  } catch {
    return json({ ok: false, code: 'down', message: 'We could not save your enquiry just now. Your answers are still in the form: try again in a minute, or write to us on Telegram.' }, 503);
  }
}
