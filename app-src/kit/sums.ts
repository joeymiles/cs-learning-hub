/* Small calculations that the hands-on drawings of the Notes lessons share. Everything runs in the reader's browser. */

/** SHA-256 of a text, as 64 hexadecimal digits. */
export function sha256(input: string): string {
  const bytes: number[] = Array.from(new TextEncoder().encode(input));
  const rr = (v: number, a: number) => (v >>> a) | (v << (32 - a));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i++) words[i >> 2] = (words[i >> 2] || 0) | (bytes[i] << ((3 - (i % 4)) * 8));
  words.push((bitLen / 4294967296) | 0, bitLen | 0);
  let hash = H.slice();
  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16), old = hash.slice();
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const w15 = w[i - 15], w2 = w[i - 2];
        w[i] = (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0;
      }
      const a = hash[0], e = hash[4];
      const t1 = (hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + K[i] + w[i]) | 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))) | 0;
      hash = [(t1 + t2) | 0, a, hash[1], hash[2], (hash[3] + t1) | 0, e, hash[5], hash[6]];
    }
    hash = hash.map((h, i) => (h + old[i]) | 0);
  }
  return hash.map(h => (h >>> 0).toString(16).padStart(8, "0")).join("");
}
// The constants of SHA-256: the first 32 bits after the point of the square roots (H) and cube roots (K) of the primes.
const PRIMES = (() => { const p: number[] = []; for (let c = 2; p.length < 64; c++) if (p.every(q => c % q)) p.push(c); return p; })();
const part = (x: number) => ((x % 1) * 4294967296) | 0;
const H = PRIMES.slice(0, 8).map(p => part(Math.sqrt(p)));
const K = PRIMES.map(p => part(Math.cbrt(p)));

/** A source of numbers from 0 up to 1 that gives the same row for the same seed (mulberry32), so that a drawing looks
    the same every time and a button "New numbers" only has to change the seed. Not for secrets. */
export function numbers(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** The numbers 0 to n - 1 in a mixed order. next: a source from numbers(), or Math.random. */
export function mixedOrder(n: number, next: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
