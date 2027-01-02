import { readClient } from '@/server/client-session';
import { fileClient } from '@/server/mobile-views/account-files';
import { pdfResponse } from '@/server/files';
import { statementPdf, type StatementDoc } from '@/server/invoice-pdf';

// The client's statement of account as a PDF: every invoice and every payment, drawn when asked.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const c = await fileClient(req, 'statement', new URL(req.url).searchParams.get('c') ?? '');
  const d = c ? await readClient<StatementDoc | null>(c, 'statement') : null;
  if (!d) return new Response('Not found', { status: 404 });
  return pdfResponse(await statementPdf(d, new Date()), 'TokenRocket-statement-of-account.pdf');
}
