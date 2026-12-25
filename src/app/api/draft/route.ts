import { after } from 'next/server';
import { rpc } from '@/lib/db/repo';
import { planOf } from '@/features/tools/plan';
import { kickEmail } from '@/server/email-pipeline';
import { onOurPage } from '@/server/human';
import { countryOf, json, rateKey } from '@/server/request';

// "Save and finish later" on the enquiry form: the answers so far are kept and a link is emailed to the visitor, who
// asked for it. The database validates, rate limits and decides; the link's token leaves only by email.
export const dynamic = 'force-dynamic';
const FIELDS = ['name', 'email', 'project_name', 'stage', 'budget_band', 'timeline', 'launch_date', 'chain', 'telegram', 'heard_from', 'message', 'service_slug'] as const;
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  let b: Record<string, unknown> | null = null;
  try { const x: unknown = raw.length <= 20_000 ? JSON.parse(raw) : null; b = x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null; } catch { b = null; }
  if (!b) return json({ ok: false, message: 'The form could not be read. Reload the page and try again.' }, 400);
  if (typeof b.website === 'string' && b.website.trim()) return json({ ok: true });
  if (!onOurPage(req.headers)) return json({ ok: false, message: 'We could not confirm you are a person. Reload the page and try again.' }, 403);
  const p: Record<string, unknown> = {};
  for (const k of FIELDS) if (typeof b[k] === 'string') p[k] = (b[k] as string).slice(0, 4000);
  if (Array.isArray(b.services)) p.services = b.services.filter((x): x is string => typeof x === 'string').slice(0, 12);
  const plan = planOf(b.plan);
  if (plan) p.plan = plan;
  try {
    const r = await rpc<{ ok: boolean; code?: string; message?: string }>('draft_save', { p, p_rate_key: await rateKey(req.headers), p_country: countryOf(req.headers) });
    if (r.ok) after(kickEmail);
    return json({ ok: r.ok, message: r.message }, r.ok ? 200 : r.code === 'rate' ? 429 : r.code === 'region' ? 403 : 422);
  } catch { return json({ ok: false, message: 'We could not save your answers just now. They are still in the form: try again in a minute.' }, 503); }
}
