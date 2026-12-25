/** Text the database cannot store (a zero byte, half of a surrogate pair) is dropped or replaced before a call, so one
 *  odd character in a pasted message never fails the whole form. */
export function storable<T>(v: T): T {
  if (typeof v === 'string') return ([...v].some((c) => c === '\0' || (c.length === 1 && c >= '\ud800' && c <= '\udfff')) ? Buffer.from(v).toString().split('\0').join('') : v) as T;
  if (Array.isArray(v)) return v.map(storable) as T;
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [storable(k), storable(x)])) as T;
  return v;
}
