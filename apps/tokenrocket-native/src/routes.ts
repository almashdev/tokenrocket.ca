import type { ComponentType } from 'react';
import { siteRoutes } from './routes-site.ts';
import { accountRoutes } from './routes-account.ts';
import { staffRoutes } from './routes-staff.ts';
import { adminRoutes } from './routes-admin.ts';

const table = [...siteRoutes, ...accountRoutes, ...staffRoutes, ...adminRoutes];
/** Match "/staff/leads/123" against a pattern like "/staff/leads/:id" (same rule as the server). */
export function matches(route: string, path: string): boolean {
  const a = route.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  const star = a[a.length - 1] === '*';
  if (star ? b.length < a.length - 1 : a.length !== b.length) return false;
  return a.every((s, i) => s === '*' || s.startsWith(':') || s === b[i]);
}
export const screenFor = (path: string): ComponentType<{ path: string }> | null => table.find(([r]) => matches(r, path.split('?')[0]))?.[1] ?? null;
