import { createElement, type ComponentType } from 'react';

// Route table for the admin area: website route pattern (same :param style as the server views) to a screen component.
// Every other Admin page is screens/AdminView.tsx (the generic view behind the phone unlock).
// The screens load on first use, so the route table stays importable from node tests.
const Charted: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminCharted').AdminCharted, p);
const View: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminView').AdminView, p);
const Seo: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminSeo').AdminSeo, p);
export const adminRoutes: Array<[string, ComponentType<{ path: string }>]> = [...['health', 'stats', 'kpis', 'self-healing'].map((r): [string, ComponentType<{ path: string }>] => [`/admin/${r}`, Charted]),
  // SEO has its charts too, and is where Connect Search Console comes back (the universal link /app/seo-callback)
  // (or tokenrocket://seo-callback, the button on that link's fallback page)
  ['/admin/seo', Seo], ['/app/seo-callback', Seo], ['/seo-callback', Seo], ['/admin/*', View]];
