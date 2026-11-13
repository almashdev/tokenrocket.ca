// `select app.fn(p_a => $1, ...)` with named arguments. Objects and arrays travel as JSON text and are cast in SQL
// (`$n::text::jsonb`), so the driver never encodes them a second time.
const NAME = /^[a-z_][a-z0-9_]*$/;
export function callSql(schema: string, fn: string, args: Record<string, unknown>): { text: string; params: unknown[] } {
  if (!NAME.test(schema) || !NAME.test(fn)) throw new Error('Bad function name.');
  const keys = Object.keys(args);
  const isJson = (v: unknown) => v !== null && typeof v === 'object' && !(v instanceof Date);
  const list = keys.map((k, i) => { if (!NAME.test(k)) throw new Error('Bad argument name.'); return `${k} => $${i + 1}${isJson(args[k]) ? '::text::jsonb' : ''}`; });
  return { text: `select ${schema}.${fn}(${list.join(', ')}) as r`, params: keys.map((k) => (isJson(args[k]) ? JSON.stringify(args[k]) : args[k] ?? null)) };
}
