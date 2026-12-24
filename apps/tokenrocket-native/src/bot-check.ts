// The phone's side of the enquiry form's bot check (server: src/server/mobile-views/bot-check-logic.ts in the site): find a
// number whose SHA-256 with the server's question starts with enough zero bits. Pure TypeScript, no crypto module needed;
// it works in short bursts with a pause between, so typing never stutters.
const K = new Uint32Array(64);
const H0 = new Uint32Array(8);
{
  // the constants are the fractional parts of the square and cube roots of the first primes, as the standard defines them
  let n = 0;
  for (let c = 2; n < 64; c++) {
    let prime = true;
    for (let d = 2; d * d <= c; d++) if (c % d === 0) { prime = false; break; }
    if (!prime) continue;
    const frac = (x: number) => ((x - Math.floor(x)) * 4294967296) >>> 0;
    if (n < 8) H0[n] = frac(Math.sqrt(c));
    K[n++] = frac(Math.cbrt(c));
  }
}
const W = new Uint32Array(64);
const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));
/** SHA-256 of an ASCII text. */
export function sha256(text: string): Uint8Array {
  const len = text.length, total = ((len + 72) >> 6) << 6;
  const m = new Uint8Array(total);
  for (let i = 0; i < len; i++) m[i] = text.charCodeAt(i) & 255;
  m[len] = 128;
  new DataView(m.buffer).setUint32(total - 4, len * 8);
  const h = Uint32Array.from(H0);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = (m[o + i * 4]! << 24) | (m[o + i * 4 + 1]! << 16) | (m[o + i * 4 + 2]! << 8) | m[o + i * 4 + 3]!;
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15]!, b = W[i - 2]!;
      W[i] = (W[i - 16]! + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7]! + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
    }
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, x = h[7]!;
    for (let i = 0; i < 64; i++) {
      const t1 = (x + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + W[i]!) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      x = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0]! += a; h[1]! += b; h[2]! += c; h[3]! += d; h[4]! += e; h[5]! += f; h[6]! += g; h[7]! += x;
  }
  const out = new Uint8Array(32), v = new DataView(out.buffer);
  h.forEach((n, i) => v.setUint32(i * 4, n));
  return out;
}
function enough(hash: Uint8Array, bits: number): boolean {
  let n = 0;
  for (const b of hash) { if (b === 0) { n += 8; continue; } n += Math.clz32(b) - 24; break; }
  return n >= bits;
}
/** The answer as text, or null when the server asks for more work than a phone should do. */
export async function solve(question: string, bits: number, rest: () => Promise<unknown> = () => new Promise((r) => setTimeout(r, 0))): Promise<string | null> {
  if (bits > 20) return null;
  for (let i = 0, t = Date.now(); i < 2 ** (bits + 6); i++) {
    if (enough(sha256(`${question}:${i}`), bits)) return String(i);
    if (Date.now() - t > 12) { await rest(); t = Date.now(); }
  }
  return null;
}
