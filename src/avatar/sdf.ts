import { BufferAttribute, BufferGeometry } from 'three';

/**
 * Volums tous: cada peça es descriu amb la distància a la seva superfície, i d'aquí surt una malla suau. Dues formes que es toquen
 * es fonen soles, sense cap costura. Tot es fa al telèfon en uns mil·lisegons: no es baixa cap model.
 */
export type Sdf = (x: number, y: number, z: number) => number;
export type V3 = [number, number, number];
export const lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a: number, b: number, x: number) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Unió suau: `k` és l'amplada de la fusió */
export const uneix = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const talla = (a: number, b: number, k: number) => -uneix(-a, -b, k);
export const bola = (x: number, y: number, z: number, c: V3, r: number) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
/** Càpsula que pot canviar de gruix d'un extrem a l'altre */
export function capsula(x: number, y: number, z: number, a: V3, b: V3, r0: number, r1 = r0) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = lim(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r0, r1, t); }
/** El·lipsoide amb un exponent: 2 és rodó i, com més alt, més quadrat */
export function ellipsoide(x: number, y: number, z: number, c: V3, r: V3, p = 2) { const X = Math.abs(x - c[0]) / r[0], Y = Math.abs(y - c[1]) / r[1], Z = Math.abs(z - c[2]) / r[2], f = p === 2 ? Math.sqrt(X * X + Y * Y + Z * Z) : (X ** p + Y ** p + Z ** p) ** (1 / p); if (f < 1e-4) return -Math.min(...r); return Math.hypot(x - c[0], y - c[1], z - c[2]) * (1 - 1 / f); }
export function normal(f: Sdf, x: number, y: number, z: number, e = 0.06): V3 { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }

/** Malla de la superfície dins d'una caixa (surface nets). Primer mira en gros i només refina on hi passa la superfície. */
export function malla(f: Sdf, a: V3, b: V3, h: number, uv = 0.25): BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((b[i]! - a[i]!) / h / 4) * 4 + 1) as V3, [nx, ny, nz] = n, G = new Float32Array(nx * ny * nz).fill(1e3), ix = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const at = (i: number, j: number, k: number) => f(a[0] + i * h, a[1] + j * h, a[2] + k * h), R = 2 * Math.sqrt(3) * h * 1.7;
  for (let k = 0; k + 4 < nz; k += 4) for (let j = 0; j + 4 < ny; j += 4) for (let i = 0; i + 4 < nx; i += 4) { const c = at(i + 2, j + 2, k + 2); if (Math.abs(c) > R) { const s = Math.sign(c) * 1e3; for (let q = 0; q <= 4; q++) for (let r = 0; r <= 4; r++) for (let t = 0; t <= 4; t++) { const m = ix(i + t, j + r, k + q); if (G[m] === 1e3) G[m] = s; } continue; } for (let q = 0; q <= 4; q++) for (let r = 0; r <= 4; r++) for (let t = 0; t <= 4; t++) { const m = ix(i + t, j + r, k + q); if (Math.abs(G[m]!) === 1e3) G[m] = at(i + t, j + r, k + q); } }
  const P: number[] = [], N: number[] = [], I: number[] = [], id = new Int32Array(nx * ny * nz).fill(-1), g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { const v = G[ix(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]!; g[q] = v; if (v < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) { if (q & e) continue; const u = g[q]!, w = g[q | e]!; if (u < 0 === w < 0) continue; const t = Math.abs(u) > 900 || Math.abs(w) > 900 ? 0.5 : u / (u - w); x += (q & 1) + (e === 1 ? t : 0); y += ((q >> 1) & 1) + (e === 2 ? t : 0); z += (q >> 2) + (e === 4 ? t : 0); c++; }
    let X = a[0] + (i + x / c) * h, Y = a[1] + (j + y / c) * h, Z = a[2] + (k + z / c) * h; let nn = normal(f, X, Y, Z, h * 0.5); const d = lim(f(X, Y, Z), -h * 0.5, h * 0.5); X -= nn[0] * d; Y -= nn[1] * d; Z -= nn[2] * d; nn = normal(f, X, Y, Z, h * 0.6);
    id[ix(i, j, k)] = P.length / 3; P.push(X, Y, Z); N.push(...nn);
  }
  const quad = (p: number, q: number, r: number, s: number, gira: boolean) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; if (gira) I.push(p, r, q, q, r, s); else I.push(p, q, r, q, s, r); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = G[ix(i, j, k)]! < 0;
    if (s !== G[ix(i + 1, j, k)]! < 0) quad(id[ix(i, j - 1, k - 1)]!, id[ix(i, j, k - 1)]!, id[ix(i, j - 1, k)]!, id[ix(i, j, k)]!, !s);
    if (s !== G[ix(i, j + 1, k)]! < 0) quad(id[ix(i - 1, j, k - 1)]!, id[ix(i, j, k - 1)]!, id[ix(i - 1, j, k)]!, id[ix(i, j, k)]!, s);
    if (s !== G[ix(i, j, k + 1)]! < 0) quad(id[ix(i - 1, j - 1, k)]!, id[ix(i, j - 1, k)]!, id[ix(i - 1, j, k)]!, id[ix(i, j, k)]!, !s);
  }
  const o = new BufferGeometry(), n3 = P.length / 3, U = new Float32Array(n3 * 2); for (let i = 0; i < n3; i++) { U[i * 2] = (P[i * 3]! + P[i * 3 + 2]! * 0.7) * uv; U[i * 2 + 1] = P[i * 3 + 1]! * uv; }
  o.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); o.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); o.setAttribute('uv', new BufferAttribute(U, 2)); o.setIndex(new BufferAttribute(n3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); return o;
}
