import 'server-only';
import { buildPass, walletReady as ready } from '@almash/kit/wallet';
import { env } from '@/lib/env';

// An Apple Wallet pass for a client's project. Signing needs TokenRocket's own Pass Type ID certificate from the Apple
// Developer account; until the five WALLET_* values are set, walletReady() is false and the button is hidden.
export const walletReady = (): boolean => ready(env.wallet);

export interface PassProject { number: string; project_name: string; status: string; starts_on: string | null }
export async function projectPass(p: PassProject, statusLabel: string, projectUrl: string): Promise<Uint8Array> {
  return buildPass(env.wallet, {
    serial: p.number, organization: 'TokenRocket', description: `TokenRocket project ${p.number}`,
    primary: { label: 'PROJECT', value: p.project_name },
    secondary: [{ key: 'status', label: 'STATUS', value: statusLabel }, ...(p.starts_on ? [{ key: 'start', label: 'STARTED', value: `${p.starts_on}T12:00:00.000Z`, date: true }] : [])],
    auxiliary: [{ key: 'number', label: 'PROJECT NUMBER', value: p.number }],
    back: [{ key: 'manage', label: 'Your project', value: projectUrl }],
    colors: { foreground: 'rgb(255, 255, 255)', background: 'rgb(2, 4, 8)', label: 'rgb(200, 200, 200)' },
  });
}
