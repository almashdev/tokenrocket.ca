import { createHash, createHmac } from 'node:crypto';

// Bitcoin receiving addresses from an account-level extended PUBLIC key (BIP32 public derivation, receive branch 0):
// zpub gives native segwit addresses (bc1q..., BIP84), xpub gives legacy addresses (1..., BIP44). Public keys only:
// nothing here can sign or spend. Used on the server to give each invoice an address of its own.

const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G: Point = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
type Point = readonly [bigint, bigint] | null;

const mod = (a: bigint, m = P) => ((a % m) + m) % m;
function inv(a: bigint): bigint {
  let [lo, hi, x0, x1] = [mod(a), P, 1n, 0n];
  while (lo > 1n) { const q = hi / lo; [lo, hi] = [hi - q * lo, lo]; [x0, x1] = [x1 - q * x0, x0]; }
  return mod(x0);
}
function add(a: Point, b: Point): Point {
  if (!a) return b;
  if (!b) return a;
  if (a[0] === b[0] && mod(a[1] + b[1]) === 0n) return null;
  const l = a[0] === b[0] ? mod(3n * a[0] * a[0] * inv(2n * a[1])) : mod((b[1] - a[1]) * inv(b[0] - a[0]));
  const x = mod(l * l - a[0] - b[0]);
  return [x, mod(l * (a[0] - x) - a[1])];
}
export function mul(k: bigint, pt: Point = G): Point {
  let r: Point = null, q = pt;
  for (let n = k; n > 0n; n >>= 1n) { if (n & 1n) r = add(r, q); q = add(q, q); }
  return r;
}
const toBig = (b: Uint8Array) => BigInt('0x' + (Buffer.from(b).toString('hex') || '0'));
const be32 = (n: bigint) => Buffer.from(n.toString(16).padStart(64, '0'), 'hex');
export function compress(pt: Point): Buffer {
  if (!pt) throw new Error('point at infinity');
  return Buffer.concat([Buffer.from([pt[1] & 1n ? 3 : 2]), be32(pt[0])]);
}
function decompress(b: Uint8Array): Point {
  if (b.length !== 33 || (b[0] !== 2 && b[0] !== 3)) throw new Error('not a compressed public key');
  const x = toBig(b.subarray(1));
  let y = 1n, e = (P + 1n) / 4n, base = mod(x * x * x + 7n);
  for (; e > 0n; e >>= 1n) { if (e & 1n) y = mod(y * base); base = mod(base * base); }
  if (mod(y * y) !== mod(x * x * x + 7n)) throw new Error('not on the curve');
  return [x, (y & 1n) === BigInt(b[0]! & 1) ? y : P - y];
}

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest();
export const hash160 = (b: Uint8Array) => createHash('ripemd160').update(sha256(b)).digest();
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function base58check(payload: Uint8Array): string {
  const full = Buffer.concat([payload, sha256(sha256(payload)).subarray(0, 4)]);
  let n = toBig(full), s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const byte of full) { if (byte !== 0) break; s = '1' + s; }
  return s;
}
function unbase58check(s: string): Buffer {
  let n = 0n;
  for (const ch of s) { const i = B58.indexOf(ch); if (i < 0) throw new Error('not base58'); n = n * 58n + BigInt(i); }
  let hex = n.toString(16); if (hex.length % 2) hex = '0' + hex;
  const lead = s.match(/^1*/)![0].length;
  const full = Buffer.concat([Buffer.alloc(lead), Buffer.from(hex, 'hex')]);
  const body = full.subarray(0, -4);
  if (!sha256(sha256(body)).subarray(0, 4).equals(full.subarray(-4))) throw new Error('bad checksum');
  return body;
}

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(values: number[]): number {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) { const top = chk >>> 25; chk = ((chk & 0x1ffffff) << 5) ^ v; for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i]!; }
  return chk >>> 0;
}
/** A segwit v0 address (bech32, BIP173) for a 20-byte witness program. */
export function segwitV0(hrp: string, program: Uint8Array): string {
  const data = [0];
  let acc = 0, bits = 0;
  for (const b of program) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; data.push((acc >>> bits) & 31); } }
  if (bits) data.push((acc << (5 - bits)) & 31);
  const exp = [...hrp].map((c) => c.charCodeAt(0) >> 5).concat([0], [...hrp].map((c) => c.charCodeAt(0) & 31));
  const pm = polymod([...exp, ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  const check = [0, 1, 2, 3, 4, 5].map((i) => (pm >>> (5 * (5 - i))) & 31);
  return hrp + '1' + [...data, ...check].map((d) => CHARSET[d]).join('');
}

export interface ExtKey { kind: 'xpub' | 'zpub'; depth: number; chainCode: Buffer; key: Buffer }
const VERSIONS: Record<string, ExtKey['kind']> = { '0488b21e': 'xpub', '04b24746': 'zpub' };
export function parseExtPub(s: string): ExtKey {
  const b = unbase58check(s.trim());
  if (b.length !== 78) throw new Error('wrong length');
  const kind = VERSIONS[b.subarray(0, 4).toString('hex')];
  if (!kind) throw new Error('not an xpub or zpub (a private key is never accepted)');
  decompress(b.subarray(45, 78));
  return { kind, depth: b[4]!, chainCode: Buffer.from(b.subarray(13, 45)), key: Buffer.from(b.subarray(45, 78)) };
}
/** Public child derivation (non-hardened index only). */
export function childPub(parent: { chainCode: Buffer; key: Buffer }, index: number): { chainCode: Buffer; key: Buffer } {
  if (!Number.isInteger(index) || index < 0 || index >= 0x80000000) throw new Error('index out of range');
  const data = Buffer.alloc(37); parent.key.copy(data, 0); data.writeUInt32BE(index, 33);
  const I = createHmac('sha512', parent.chainCode).update(data).digest();
  const il = toBig(I.subarray(0, 32));
  if (il >= N) throw new Error('invalid child, use the next index');
  const pt = add(mul(il), decompress(parent.key));
  return { chainCode: Buffer.from(I.subarray(32)), key: compress(pt) };
}
/** The receiving address at index i (path account/0/i) of an account xpub (legacy) or zpub (native segwit). */
export function receiveAddress(extPub: string, index: number): string {
  const acct = parseExtPub(extPub);
  const key = childPub(childPub(acct, 0), index).key;
  return acct.kind === 'zpub' ? segwitV0('bc', hash160(key)) : base58check(Buffer.concat([Buffer.from([0]), hash160(key)]));
}
