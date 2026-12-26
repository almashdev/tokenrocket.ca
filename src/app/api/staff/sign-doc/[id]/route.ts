import { fileStaff } from '@/server/mobile-views/staff-files';
import { signDocs } from '@/server/sign-docs';
import { currentStaff } from '@/server/staff-session';

// One document to sign: GET the PDF (?what=signed; also by the app's 5-minute signed link), POST save, send, remind, link,
// withdraw, reopen and copy.
export const dynamic = 'force-dynamic';
export const GET = async (req: Request, ctx: { params: Promise<{ id: string }> }) => signDocs.staffDoc(req, await fileStaff(req), (await ctx.params).id);
export const POST = async (req: Request, ctx: { params: Promise<{ id: string }> }) => signDocs.staffDoc(req, await currentStaff(), (await ctx.params).id);
