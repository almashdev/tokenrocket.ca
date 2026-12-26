import 'server-only';
import { headers } from 'next/headers';
import { createLeadsRoute, leadOp, type LeadsDeps } from '@almash/kit/leads/server';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { rateKey } from './request';
import { currentStaff } from './staff-session';

// A form left unfinished (REQ-112): the contact typed into it, kept by the site's /api/lead/typed and the app. The database (lead_typed) makes a
// lead of it when the person does not send the form. Nothing is ever written to them by the site.
const who = async () => rateKey(await headers());
const deps: LeadsDeps = {
  rpc: async <T,>(name: Parameters<LeadsDeps['rpc']>[0], p: Record<string, unknown>) =>
    (name === 'lead_typed' || name === 'lead_form_done' || name === 'lead_forget' ? rpc<T>(name, { p }) : (null as T)),   // no phone box here
  forms: { home: { finish: false }, contact: { finish: false }, service: { finish: false } },
  // the limit fails closed: when the check cannot run, nothing is kept
  visitor: who, limit: async (action, max, window) => (await rpc<boolean>('rate_check', { p_key: `${action}:${await who()}`, p_max: max, p_window: window }).catch(() => false)) !== false,
  account: async () => null, staff: async () => !!(await currentStaff()), allowHeadless: !env.isProd
};
export const unsentRoute = createLeadsRoute(deps);
export const unsentFromApp = (b: unknown) => leadOp({ ...deps, staff: undefined }, b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : {});
