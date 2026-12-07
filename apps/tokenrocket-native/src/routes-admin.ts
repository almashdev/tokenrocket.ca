import { createElement, type ComponentType } from 'react';

// Route table for the admin area: website route pattern (same :param style as the server views) to a screen component.
// Every Admin page without an entry here is drawn by the generic ViewScreen (screens/AdminView.tsx is the same thing).
// The screens load on first use, so the route table stays importable from node tests.
const Charted: ComponentType<{ path: string }> = (p) => createElement(require('./screens/AdminCharted').AdminCharted, p);
export const adminRoutes: Array<[string, ComponentType<{ path: string }>]> = ['health', 'stats', 'kpis', 'seo', 'self-healing'].map((r) => [`/admin/${r}`, Charted]);
