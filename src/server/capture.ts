import { pageField } from '@almash/kit/track';
import 'server-only';
import { readPageRef } from '@almash/kit/personal-page/model';
import { verifyTurnstile } from '@almash/kit/security';
import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { handleOf } from '@/lib/team';
import { planOf } from '@/features/tools/plan';
import { clientIp, countryOf, rateKey } from './request';

export interface CaptureResult { ok: boolean; code?: string; message?: string; missing?: string[]; number?: string; token?: string; duplicate?: boolean }
const FIELDS = ['name', 'email', 'project_name', 'stage', 'budget_band', 'timeline', 'launch_date', 'chain', 'message', 'links', 'telegram', 'heard_from', 'form', 'service_slug', 'visitor', 'sid', 'path', 'referrer'] as const;

/** The enquiry form's server side: bot check, then the database decides (validation, rate limit, region, dedupe). */
export async function captureEnquiry(body: unknown, headers: Headers): Promise<CaptureResult> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, code: 'bad', message: 'The form could not be read. Reload the page and try again.' };
  const b = body as Record<string, unknown>;
  // honeypot: a field people never see
  if (typeof b.website === 'string' && b.website.trim()) return { ok: true, number: 'TR-0', duplicate: true };
  const human = await verifyTurnstile({ secret: env.turnstileSecret, token: typeof b.turnstile === 'string' ? b.turnstile : null, ip: clientIp(headers), allowMissingSecret: !env.isProd });
  if (!human) return { ok: false, code: 'bot', message: 'We could not confirm you are a person. Tick the check box above the button and send again.' };
  const p: Record<string, unknown> = {};
  for (const k of FIELDS) if (typeof b[k] === 'string') p[k] = k === 'path' || k === 'referrer' ? pageField(b[k]) : (b[k] as string).slice(0, 4000);
  if (Array.isArray(b.services)) p.services = b.services.filter((x): x is string => typeof x === 'string').slice(0, 12);
  const plan = planOf(b.plan);
  if (plan) p.plan = plan;
  if (b.utm && typeof b.utm === 'object' && !Array.isArray(b.utm)) p.utm = Object.fromEntries(Object.entries(b.utm as Record<string, unknown>).filter(([k, v]) => /^[a-z]{3,10}$/.test(k) && typeof v === 'string').slice(0, 5).map(([k, v]) => [k, (v as string).slice(0, 120)]));
  p.consent_marketing = b.consent_marketing === true;
  const ref = /(?:^|;\s*)tr_ref=([A-Z0-9]{6,12})(?:;|$)/.exec(headers.get('cookie') ?? '')?.[1];
  if (ref) p.ref = ref;
  const who = { p_rate_key: await rateKey(headers), p_country: countryOf(headers) };
  // the form on a personal page; any other form still goes to the person whose page sent the visitor (the cookie ak_page)
  const person = handleOf(b.page);
  if (person) return rpc<CaptureResult>('page_lead', { p: { ...p, page: person }, ...who });
  const sentBy = readPageRef(headers.get('cookie'));
  return rpc<CaptureResult>('capture_enquiry', { p: sentBy ? { ...p, page: sentBy } : p, ...who });
}
