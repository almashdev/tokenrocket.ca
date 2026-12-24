import { rpc } from '@/lib/db/repo';
import { fileClient } from '@/server/mobile-views/account-files';
import { pdfResponse } from '@/server/files';
import { statementPdf, type StatementDoc } from '@/server/invoice-pdf';

// The client's statement of account as a PDF: every invoice and every payment, drawn when asked.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const c = await fileClient(req, 'statement', new URL(req.url).searchParams.get('c') ?? '');
  const d = c ? await rpc<StatementDoc | null>('client_statement', { p_client: c }) : null;
  if (!d) return new Response('Not found', { status: 404 });
  return pdfResponse(await statementPdf(d, new Date()), 'TokenRocket-statement-of-account.pdf');
}
