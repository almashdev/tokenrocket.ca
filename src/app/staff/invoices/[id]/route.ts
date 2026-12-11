import { rpc } from '@/lib/db/repo';
import { pdfResponse } from '@/server/files';
import { invoicePdf, type InvoiceDoc } from '@/server/invoice-pdf';
import { fileStaff } from '@/server/mobile-views/staff-files';

// An invoice as a PDF for staff: the web session, or the app's 5-minute signed link. The database decides who may read it.

export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const s = await fileStaff(req);
  const d = s && /^[0-9a-f-]{36}$/.test(id) ? await rpc<InvoiceDoc | null>('invoice_doc', { p_client: null, p_staff: s.id, p_invoice: id }) : null;
  if (!d) return new Response('Not found', { status: 404 });
  return pdfResponse(await invoicePdf(d), `${d.number}.pdf`);
}
