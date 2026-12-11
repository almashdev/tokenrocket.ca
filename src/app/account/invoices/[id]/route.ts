import { rpc } from '@/lib/db/repo';
import { fileClient } from '@/server/mobile-views/account-files';
import { pdfResponse } from '@/server/files';
import { invoicePdf, type InvoiceDoc } from '@/server/invoice-pdf';

// The client's own invoice as a PDF, drawn when asked.
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const c = await fileClient(req, 'invoice', id);
  const d = c && /^[0-9a-f-]{36}$/.test(id) ? await rpc<InvoiceDoc | null>('invoice_doc', { p_client: c, p_staff: null, p_invoice: id }) : null;
  if (!d) return new Response('Not found', { status: 404 });
  return pdfResponse(await invoicePdf(d), `${d.number}.pdf`);
}
