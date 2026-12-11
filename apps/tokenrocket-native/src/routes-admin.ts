import { createElement, type ComponentType } from 'react';

// Route table for the admin area: website route pattern (same :param style as the server views) to a screen component.
// Every Admin page without an entry here is drawn by the generic ViewScreen (screens/AdminView.tsx is the same thing).
// The screens load on first use, so the route table stays importable from node tests.
const Charted: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminCharted').AdminCharted, p);
const Seo: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminSeo').AdminSeo, p);
export const adminRoutes: Array<[string, ComponentType<{ path: string }>]> = [...['health', 'stats', 'kpis', 'self-healing'].map((r): [string, ComponentType<{ path: string }>] => [`/admin/${r}`, Charted]),
  // SEO has its charts too, and is where Connect Search Console comes back (the universal link /app/seo-callback)
  ['/admin/seo', Seo], ['/app/seo-callback', Seo]];
