import { gameCall } from '@/server/game'
import { json } from '@/server/request'

export const dynamic = 'force-dynamic'
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text()
  if (raw.length > 5_000) return json({ ok: false, message: 'That is too much text.' }, 413)
  let body: unknown
  try { body = JSON.parse(raw) } catch { return json({ ok: false, message: 'The game could not be read. Reload the page.' }, 400) }
  try { return json(await gameCall(body, req.headers)) } catch { return json({ ok: false, message: 'We could not save that just now. Try again in a minute.' }, 503) }
}
