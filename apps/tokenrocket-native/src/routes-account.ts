import type { ComponentType } from 'react';

// Route table for the account area: website route pattern (same :param style as the server views) to a screen component.
// A route with no entry here is drawn by the generic ViewScreen from its server view.
export const accountRoutes: Array<[string, ComponentType<{ path: string }>]> = [];
