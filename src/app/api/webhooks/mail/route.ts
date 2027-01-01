import { takeMail } from '@almash/kit/mail-in';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';

// An email to one of our desks (platform REQ-142). Cloudflare hands each one to our mail worker, which signs it with MAIL_IN_SECRET and sends it here;
// anything unsigned is refused, and without the secret the door is shut. What a person wrote becomes a lead (app.inbound_mail_take), which an
// agent and then a person answer. A failure answers 500, so the worker sends it again.
export const dynamic = 'force-dynamic';
const DESKS = ['hello', 'projects', 'privacy'].map((d) => `${d}@tokenrocket.ca`);
const CUSTOMER = /\b(token|launch|project|proposal|whitepaper|tokenomics|listing|smart contract|community|statement of work|TR-?\d+)\b/i;
export const POST = (req: Request): Promise<Response> => takeMail(req, { secret: env.mailInSecret ?? '', ours: DESKS, customer: CUSTOMER, file: (p) => rpc('inbound_mail_take', { p }) });
