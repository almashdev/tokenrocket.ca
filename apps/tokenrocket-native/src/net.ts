// One fetch for every API call: a slow network ends as "No connection" after a while instead of a page that loads for ever.
export const TIMEOUT_MS = 20_000;
type Init = { method: string; headers: Record<string, string>; body?: string };
export async function timedFetch(url: string, init: Init, f: typeof fetch = fetch, ms = TIMEOUT_MS): Promise<{ status: number; json: () => Promise<unknown> }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await f(url, { ...init, signal: stop.signal });
    const text = await r.text();   // the body too is inside the time limit
    return { status: r.status, json: async () => JSON.parse(text) as unknown };
  } finally { clearTimeout(t); }
}
