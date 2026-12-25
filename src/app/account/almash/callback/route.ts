import { almash } from '@/server/almash-login';

export const dynamic = 'force-dynamic';
export const GET = (req: Request): Promise<Response> => almash().callback(req);
