import { rpc } from '@/lib/db/repo';
import { fileClient } from '@/server/mobile-views/account-files';

// The project's milestone dates as a calendar file (all-day events), for the client's own calendar.
export const dynamic = 'force-dynamic';
const esc = (s: string) => s.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\r?\n/g, '\\n');
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const c = await fileClient(req, 'calendar', id);
  const p = c && /^[0-9a-f-]{36}$/.test(id) ? await rpc<{ number: string; project_name: string; milestones: Array<{ id: string; title: string; due_on: string | null }> } | null>('client_project', { p_client: c, p_project: id }) : null;
  if (!p) return new Response('Not found', { status: 404 });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const events = p.milestones.filter((m) => m.due_on).map((m) => {
    const d = m.due_on!.replace(/-/g, ''), next = new Date(`${m.due_on}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
    return ['BEGIN:VEVENT', `UID:${m.id}@tokenrocket.ca`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
      `SUMMARY:${esc(`${p.number} ${m.title}`)}`, `DESCRIPTION:${esc(`${p.project_name}: milestone`)}`, 'END:VEVENT'].join('\r\n');
  });
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TokenRocket//Projects//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(`${p.number} ${p.project_name}`)}`, ...events, 'END:VCALENDAR', ''].join('\r\n');
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="${p.number}.ics"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
}
