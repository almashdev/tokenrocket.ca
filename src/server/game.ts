import { pageField } from '@almash/kit/track'
import 'server-only'
import { verifyTurnstile } from '@almash/kit/security'
import { env } from '@/lib/env'
import { rpc } from '@/lib/db/repo'
import { clientIp, rateKey } from './request'

export interface GameResult { ok: boolean; reason?: string; message?: string; token?: string; prize?: string; code?: string; valid_days?: number }

/** The cookie jar game's server side: the database decides (off, prize written, one play a day, rate limit). */
export async function gameCall(body: unknown, headers: Headers): Promise<GameResult> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, message: 'The game could not be read. Reload the page.' }
  const b = body as Record<string, unknown>
  const str = (k: string, n: number) => (typeof b[k] === 'string' ? (b[k] as string).slice(0, n) : '')
  if (b.action === 'start') return rpc<GameResult>('game_start', { p: { visitor: str('visitor', 40) }, p_rate_key: await rateKey(headers) })
  if (b.action === 'claim') {
    if (str('website', 10)) return { ok: false, message: 'Something went wrong. Try again.' }
    const human = await verifyTurnstile({ secret: env.turnstileSecret, token: str('turnstile', 4000) || null, ip: clientIp(headers), allowMissingSecret: !env.isProd })
    if (!human) return { ok: false, message: 'We could not confirm you are a person. Reload the page and try again.' }
    const p = { token: str('token', 80), name: str('name', 200), email: str('email', 260), path: pageField(b.path) ?? '', consent_marketing: b.consent_marketing === true }
    return rpc<GameResult>('game_claim', { p, p_rate_key: await rateKey(headers) })
  }
  return { ok: false, message: 'The game could not be read. Reload the page.' }
}
