import 'server-only';
import type { Ctx } from './index';

/** The staff member behind a mobile staff token, or null. Implemented by the staff sign-in slice. */
export async function mobileStaff(_req: Request): Promise<Ctx['staff'] | null> { return null; }
