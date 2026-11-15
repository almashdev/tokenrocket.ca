import 'server-only';
import { paymentsFromEnv, type PaymentsDb, type PaymentsSetup } from '@almash/kit/payments';
import { rpc } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { env } from '@/lib/env';

// Payments through the kit: Stripe in production (a live key and a webhook secret, or the first use fails and nothing
// is charged), Stripe test mode on staging, the fake provider for tests and local work (PAYMENTS_PROVIDER=fake or
// unset outside production). Chosen once per server process; the fake provider's memory is shared by every route.
const g = globalThis as unknown as { __trPayments?: PaymentsSetup };
export function payments(): PaymentsSetup {
  g.__trPayments ??= paymentsFromEnv({ PAYMENTS_PROVIDER: env.raw('PAYMENTS_PROVIDER'), STRIPE_SECRET_KEY: env.raw('STRIPE_SECRET_KEY'), STRIPE_WEBHOOK_SECRET: env.raw('STRIPE_WEBHOOK_SECRET'),
    ALMASH_ENV: env.isProd ? 'production' : env.appEnv });
  return g.__trPayments;
}
export function paymentsOrNull(): PaymentsSetup | null { try { return payments(); } catch { return null; } }
/** The kit's flows reach the database through the one checked call (src/lib/db/repo.ts). */
export const payDb: PaymentsDb = { rpc: <T>(fn: string, args?: Record<string, unknown>) => rpc<T>(fn as RpcName, args ?? {}) };
/** The publishable key for Stripe's card frame (not a secret). */
export const publishableKey = (): string => env.raw('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY') ?? '';
