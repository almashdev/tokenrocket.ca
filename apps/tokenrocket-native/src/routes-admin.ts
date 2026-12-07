import type { ComponentType } from 'react';

// Route table for the admin area: website route pattern (same :param style as the server views) to a screen component.
// A route with no entry here is drawn by the generic ViewScreen from its server view.
export const adminRoutes: Array<[string, ComponentType<{ path: string }>]> = [];
