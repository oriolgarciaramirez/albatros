import * as T from 'three';
import type { Avatar } from '../tipus';
import type { Cap } from './cap';
import { bola, malla, mix, normal, ss, talla, uneix, type Sdf, type V3 } from './sdf';

/**
 * Cabell i barba esculpits: flocs gruixuts que s'afilen, un per un, sobre una base que tapa la pell. Cada floc neix a la closca,
 * segueix la direcció del pentinat i no travessa mai el cap ni les espatlles. Mides en les unitats del cap (vegeu `cap.ts`).
 */
type Estil = { /** Flocs repartits per la closca */ n: number; ample: number; gruix: number; /** Alçada de la base */ base: number; llarg: (p: V3) => number; alt: (p: V3) => number; flux: (x: number, y: number, z: number, p: V3) => V3; pes?: number; /** Fins on cau */ talla?: number; desordre: number; ona?: number; seg?: number; lliga?: V3 };
type Floc = { p: number[]; n: number[]; ample: number; gruix: number; to: number; capa: number; punxa?: number; /** Amplada a l'arrel */ inici?: number };
const atzar = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dalt = (p: V3) => ss(1.2, 3.2, p[1]), N0 = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

function estil(a: Avatar): Estil | null {
  const g = a.girat ? -1 : 1, gorra = a.barret === 'gorra', nus: V3 = gorra ? [0, -0.4, -4.35] : a.cabell === 'monyo' ? [0, 3.4, -3.0] : [0, 1.7, -4.25];
  switch (a.cabell) {
    case 'curt': return { n: 135, ample: 1.25, gruix: 0.6, base: 0.3, desordre: 0.2, seg: 9, llarg: (p) => mix(2.3, 3.9, dalt(p)), alt: (p) => mix(0.2, 0.62, dalt(p)) + 0.35 * ss(0.5, 2.6, p[2]) * dalt(p), flux: (_x, y, z, p) => { const d = dalt(p); return [d * (0.75 * g), mix(-1, 0.25, d) + 0.2 * ss(1, 3, z), mix(z > -1 ? -0.55 : -0.1, y > 2 && z > 0.6 ? 0.7 : -0.35, d)]; } };
    case 'pentinat': return { n: 135, ample: 1.2, gruix: 0.5, base: 0.3, desordre: 0.07, seg: 11, llarg: (p) => (p[0] * g > -1.7 ? mix(2.6, 5.6, dalt(p)) : 2.6), alt: (p) => (p[0] * g > -1.7 ? mix(0.15, 0.55, dalt(p)) + 0.5 * ss(0.2, 2.6, p[2]) * dalt(p) : 0.15), flux: (x, _y, _z, p) => (p[0] * g > -1.7 ? (dalt(p) > 0.3 ? [0.75 * g + 0.1 * x, 0.1, -0.8] : [0, -0.75, -0.7]) : [-0.2 * g, -1, -0.6]) };
    case 'serrell': return { n: 130, ample: 1.3, gruix: 0.5, base: 0.32, desordre: 0.12, seg: 10, llarg: (p) => mix(2.2, 5.2, ss(0.6, 4.2, p[1])), alt: () => 0.36, flux: (x, y, z) => { const c = [0.35 * g, 0, -1.1]; return [(x - c[0]!) * 1.1 + 0.25 * g, y > 3.6 ? 0 : -1.4, (z - c[2]!) * 1.1]; }, talla: 0.9 };
    case 'ondulat': return { n: 130, ample: 1.35, gruix: 0.66, base: 0.36, desordre: 0.45, ona: 0.24, seg: 12, llarg: (p) => mix(2.8, 4.6, dalt(p)), alt: (p) => mix(0.3, 0.75, dalt(p)), flux: (x, _y, z, p) => { const d = dalt(p); return [d * (0.6 * g + 0.25 * x), mix(-1, 0.1, d), mix(-0.3, z > 0.3 ? 0.6 : -0.6, d)]; } };
    case 'mitja': case 'llarg': return { n: 150, ample: 1.7, gruix: 0.5, base: 0.32, desordre: 0.05, seg: 14, pes: 0.8, talla: a.cabell === 'llarg' ? -8.6 : -5.0, llarg: () => 16, alt: (p) => 0.2 + 0.24 * dalt(p), flux: (x, y, z, p) => { const s = p[0] * g > -0.85 ? g : -g, k = ss(-0.6, -2.6, p[2]); return y > 0.9 ? [s * mix(1.1, 0.35, k), y > 3.4 ? 0 : -0.75, mix(z > 1.6 ? -0.25 : -0.05, -1.1, k)] : [Math.abs(x) > 3.6 ? 0.04 * s : 0.22 * s, -1, z > 0 && y > -3 ? -0.22 : 0]; } };
    case 'cua': case 'monyo': return { n: 130, ample: 1.35, gruix: 0.34, base: 0.26, desordre: 0.03, seg: 10, llarg: () => 14, lliga: nus, alt: () => 0.2, flux: (x, y, z) => { const o = ss(1.3, 0.2, y) * ss(-3.4, -2.2, z) * ss(1.2, 0.2, z); return [nus[0] - x, nus[1] - y + 4 * o, nus[2] - z]; } };
    default: return null;
  }
}

/** `altres` és el que el cabell no pot travessar a part del cap: coll i espatlles, en les mateixes coordenades. */
export function creaCabell(a: Avatar, cap: Cap, altres: Sdf): { fix: T.BufferGeometry[]; penja: { g: T.BufferGeometry; eix: V3 } | null } {
  const r = atzar(11), gorra = a.barret === 'gorra', vora = (x: number, z: number) => mix(0.55, 2.05, ss(-0.9, 0.85, z / (Math.hypot(x, z) || 1))), fix: T.BufferGeometry[] = [], e = estil(a);
  if (a.cabell === 'cap') return { fix, penja: null }; const H = 0.21, caixa: [V3, V3] = [[-cap.a - 1.3, -cap.b, -cap.c - 1.3], [cap.a + 1.3, cap.b + 1.6, cap.c + 1.3]], sota = (d: number, x: number, y: number, z: number) => (gorra ? talla(d, y - vora(x, z) - 0.25, 0.1) : d);
  if (a.cabell === 'rapat') { fix.push(malla((x, y, z) => sota(talla(cap.base(x, y, z) - 0.13, -cap.closca(x, y, z) * 0.8, 0.14), x, y, z), ...caixa, H)); return { fix: fix.map(acaba), penja: null }; }
  // Rínxols: moltes boles que es toquen, amb el solc entre elles
  if (a.cabell === 'arrissat') {
    const B: { c: V3; r: number }[] = [], n = 170; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, t = i * 2.39996, q = Math.sqrt(1 - y * y), d: V3 = [Math.cos(t) * q, y, Math.sin(t) * q], s = surt(cap.base, d); if (cap.closca(...s) < 0.35 || (gorra && s[1] > vora(s[0], s[2]) - 0.2)) continue; const R = 0.62 + 0.22 * r(), al = 0.32 + 0.35 * dalt(s); B.push({ c: [s[0] + d[0] * al, s[1] + d[1] * al, s[2] + d[2] * al], r: R }); }
    const G = new Map<number, typeof B>(), clau = (x: number, y: number, z: number) => Math.round(x) * 10000 + Math.round(y) * 100 + Math.round(z), CAP: typeof B = []; for (const b of B) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const q = clau(b.c[0] + i, b.c[1] + j, b.c[2] + k), l = G.get(q); if (l) l.push(b); else G.set(q, [b]); }
    fix.push(malla((x, y, z) => { let d = talla(cap.base(x, y, z) - 0.34, -cap.closca(x, y, z) * 0.8, 0.2); for (const b of G.get(clau(x, y, z)) ?? CAP) { const q = bola(x, y, z, b.c, b.r); if (q < d + 0.35) d = uneix(d, q + 0.05 * Math.sin((x + z) * 5 + b.r * 40) * Math.sin(y * 5.5 + b.r * 90), 0.14); } return sota(d, x, y, z); }, [-cap.a - 1.9, -cap.b, -cap.c - 1.9], [cap.a + 1.9, cap.b + 2.2, cap.c + 1.9], H)); return { fix: fix.map(acaba), penja: null };
  }
  if (!e) return { fix, penja: null };
  fix.push(acaba(malla((x, y, z) => sota(talla(cap.base(x, y, z) - e.base, -cap.closca(x, y, z) * 0.8 + 0.06, 0.3), x, y, z), ...caixa, H)));
  const D: Sdf = (x, y, z) => Math.min(cap.tot(x, y, z), altres(x, y, z)), flocs: Floc[] = [], n = Math.round(e.n * 1.75);
  const creix = (s: V3, es: Estil, llarg: number, dist = D): Floc => {
    const p = [...s], ns = [...normal(cap.base, ...s, 0.1)], pas = 0.34, al = es.alt(s) * (0.85 + 0.3 * r()), gir = (r() - 0.5) * 2 * es.desordre, cg = Math.cos(gir), sg = Math.sin(gir); let [x, y, z] = s, d: V3 | null = null, nn = ns.slice() as V3; const fi = es.talla === undefined ? -99 : es.talla + 0.45 * (r() - 0.5);
    for (let fet = 0; fet < llarg; fet += pas) {
      let f = es.flux(x, y, z, s); const q = f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2], lliure = !!es.pes && y < 0.4; if (!lliure) f = [f[0] - q * nn[0], f[1] - q * nn[1], f[2] - q * nn[2]]; f = N0(f); f = N0([f[0] * cg + (nn[1] * f[2] - nn[2] * f[1]) * sg, f[1] * cg + (nn[2] * f[0] - nn[0] * f[2]) * sg, f[2] * cg + (nn[0] * f[1] - nn[1] * f[0]) * sg]);
      d = d ? N0([mix(d[0], f[0], 0.4), mix(d[1], f[1], 0.4), mix(d[2], f[2], 0.4)]) : f; x += d[0] * pas; y += d[1] * pas; z += d[2] * pas; const g = dist(x, y, z), obj = al * ss(0, 1.3, fet + pas) + 0.05; nn = normal(dist, x, y, z, 0.12);
      if (gorra && y > vora(x, z) - 0.5) { const m = 0.06 - g; x += nn[0] * m; y += nn[1] * m; z += nn[2] * m; } else if (g < obj || !lliure) { const m = (obj - g) * (g < obj ? 1 : 0.6); x += nn[0] * m; y += nn[1] * m; z += nn[2] * m; }
      p.push(x, y, z); ns.push(...nn); if (y < fi) break; if (es.lliga && Math.hypot(x - es.lliga[0], y - es.lliga[1], z - es.lliga[2]) < 0.75) break;
    }
    for (let q = 0; q < 3; q++) for (let i = 3; i < p.length - 3; i++) p[i] = p[i]! * 0.5 + (p[i - 3]! + p[i + 3]!) * 0.25;
    if (es.ona) { const f = r() * 6; for (let i = 1; i < p.length / 3; i++) { const w = Math.sin(i * 1.05 + f) * es.ona * Math.min(1, i / 3), k = i * 3; p[k]! += w * Math.cos(f); p[k + 2]! += w * Math.sin(f); p[k + 1]! += w * 0.4; } }
    return { p, n: ns, ample: es.ample * (0.8 + 0.4 * r()), gruix: es.gruix, to: r(), capa: 0.6 + 0.4 * r() };
  };
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, t = i * 2.39996, q = Math.sqrt(1 - y * y), s = surt(cap.base, [Math.cos(t) * q, y, Math.sin(t) * q]), m = cap.closca(...s); if (m < 0.12 || (gorra && s[1] > vora(s[0], s[2]) + (e.pes || e.lliga ? 0.4 : -0.1))) continue; if (e.lliga && s[1] < 1.0 && s[2] > -0.6) continue; const f = creix(s, e, e.llarg(s) * (0.85 + 0.3 * r())); if (f.p.length < 9) continue; if (m < 0.8) f.ample *= 0.8; flocs.push(f); }
  // Una filera seguida a la vora del front: els pentinats que van enrere hi neixen
  if (!gorra && a.cabell !== 'serrell') for (let i = 0; i <= 22; i++) { const az = ((i / 22) * 2 - 1) * (e.lliga || e.pes ? 1.02 : 0.9), d: V3 = [Math.sin(az) * cap.a, 0, Math.cos(az) * cap.c]; let y = 1.6, s: V3 = [0, 0, 0]; for (let q = 0; q < 12; q++) { const k = 1 - (y / cap.b) ** 2; s = surt(cap.base, N0([d[0] * Math.sqrt(k), y, d[2] * Math.sqrt(k)])); y -= (cap.closca(...s) - 0.16) * 0.7; } const f = creix(s, { ...e, desordre: e.desordre * 0.5 }, e.llarg(s)); if (f.p.length > 8) flocs.push({ ...f, ample: 0.95, inici: 0.75, capa: 0.95 }); }
  fix.push(tires(flocs, e.seg ?? 7)); let penja: { g: T.BufferGeometry; eix: V3 } | null = null;
  if (e.lliga) { const c = e.lliga, fl: Floc[] = [];
    if (a.cabell === 'cua') { for (let i = 0; i < 26; i++) { const f = i * 2.39996, h = Math.sqrt((i + 0.5) / 26), X = Math.cos(f) * h, Y = Math.sin(f) * h, L = 5.4 - 0.9 * h + 0.5 * r(), p: number[] = [], ns: number[] = []; for (let k = 0; k <= 14; k++) { const s = k / 14, ob = 0.3 + 0.85 * Math.sin(Math.min(1, s * 1.35) * Math.PI * 0.72) - 0.35 * s ** 3, caig = L * (s - 0.16 * Math.sin(s * 3)), en = 1.35 * Math.sin(Math.min(1, s * 2.2) * 1.57) + 0.1 * s; p.push(X * ob, -caig + Y * ob * 0.35 * (1 - s), -en + Y * ob * 0.75); ns.push(X, 0.25 * (1 - s), Y * 0.8 - 0.4); } fl.push({ p, n: ns, ample: 1.05, gruix: 0.5, to: r(), capa: 0.45 + 0.55 * h }); } const g = tires(fl, 12); g.translate(...c); penja = { g, eix: c }; }
    else { for (let i = 0; i < 22; i++) { const f = (i / 22) * Math.PI * 2, p: number[] = [], ns: number[] = []; for (let k = 0; k <= 10; k++) { const s = k / 10, t = f + s * 2.3, la = -1.15 + s * 2.55, R = 1.45, q: V3 = [Math.cos(t) * Math.cos(la), Math.sin(la) * 0.85, Math.sin(t) * Math.cos(la)]; p.push(q[0] * R, q[1] * R + 0.95, q[2] * R - 0.35); ns.push(...q); } fl.push({ p, n: ns, ample: 0.85, gruix: 0.3, to: r(), capa: 0.7 + 0.3 * r(), punxa: 0.4 }); } const g = tires(fl, 9); g.translate(...c); fix.push(acaba(malla((x, y, z) => bola(x, y * 1.12, z, [c[0], (c[1] + 0.95) * 1.12, c[2] - 0.35], 1.35), [c[0] - 1.7, c[1] - 0.8, c[2] - 2.1], [c[0] + 1.7, c[1] + 2.7, c[2] + 1.4], 0.2)), g); }
    const go = new T.TorusGeometry(0.62, 0.2, 8, 20); go.lookAt(new T.Vector3(0, a.cabell === 'monyo' ? 1 : 0.15, -1)); go.translate(c[0], c[1] - (a.cabell === 'monyo' ? 0.1 : 0), c[2] - 0.1); const G = acaba(go); (G.attributes.fil!.array as Float32Array).fill(0.35); fix.push(G); }
  return { fix, penja };
}

export function creaBarba(a: Avatar, cap: Cap): T.BufferGeometry[] {
  if (a.barba === 'cap' || a.barba === 'ombra') return []; const r = atzar(23), k = 1 + 0.45 * a.barbaMida, o: T.BufferGeometry[] = [], { y: my, w } = cap.boca, ple = a.barba === 'plena', M: Sdf = (x, y, z) => cap.barba(x, y, z, a.barba), caixa: [V3, V3] = [[-cap.a - 0.8, -cap.b - 1.9, -1.2], [cap.a + 0.8, my + 2.6, cap.c + 1.6]];
  const vol = (x: number, y: number) => (a.barba === 'curta' ? 0.17 * (0.8 + 0.2 * k) : (0.26 + (ple ? 0.5 : 0.36) * ss(my + 0.4, my - 1.9, y) * ss(3.6, 1.0, Math.abs(x))) * k);
  if (a.barba !== 'bigoti') o.push(acaba(malla((x, y, z) => talla(cap.base(x, y, z) - vol(x, y), -M(x, y, z), 0.16), ...caixa, 0.15)));
  const flocs: Floc[] = [], surf = (x: number, y: number, al: number): [V3, V3] => { const z = cap.z(x, y), n = normal(cap.base, x, y, z, 0.1); return [[x + n[0] * al, y + n[1] * al, z + n[2] * al], n]; };
  // Flocs de la barba: cauen seguint la mandíbula i s'ajunten a la barbeta
  if (ple || a.barba === 'perilla') { const files = ple ? 5 : 4; for (let j = 0; j < files; j++) { const u = j / (files - 1), m = ple ? 15 - j * 2 : 5; for (let i = 0; i < m; i++) { const s = (i + 0.5 + (j % 2) * 0.25) / m - 0.5, X = s * 2 * (ple ? mix(4.0, 1.9, u) : 1.15), y0 = Math.min(my - 0.62 - u * 1.25, my + 2.2 - 0) + (ple ? 1.75 * ss(1.2, 3.9, Math.abs(X)) * (1 - 0.4 * u) : 0); if (y0 < -cap.b * 0.9 || M(X, y0, cap.z(X, y0)) < 0.02) continue; const p: number[] = [], n: number[] = [], L = (0.95 + 0.6 * u) * k * (0.85 + 0.3 * r()); for (let q = 0; q <= 6; q++) { const t = q / 6, x = X * (1 - 0.16 * t), y = Math.max(-cap.b * 0.97, y0 - L * t), extra = (y0 - L * t - y) * 0.25, [b, e] = surf(x, y, vol(x, y) * (0.75 + 0.35 * Math.sin(t * 3)) + 0.05); if (q && p.at(-1)! - b[2] > 0.55) break; /* La mandíbula s'acaba aquí: més avall ja és el clatell */ p.push(b[0], b[1] + extra, b[2]); n.push(...e); } if (p.length >= 12) flocs.push({ p, n, ample: 0.95, gruix: 0.34, to: r(), capa: 0.65 + 0.35 * r() }); } } }
  // Bigoti: dues ales de tres flocs que surten del mig
  if (a.barba !== 'curta' || k > 1.1) for (const s of [1, -1]) for (let j = 0; j < 4; j++) { const p: number[] = [], n: number[] = [], L = (a.barba === 'bigoti' ? 1.95 : 1.6) * (0.85 + 0.15 * k) * (1 - 0.08 * j); for (let q = 0; q <= 8; q++) { const t = q / 8, x = s * (0.1 + L * t), y = my + 0.98 - 0.13 * j - 0.75 * t ** 2.1 * (1 - 0.1 * j) + (a.barba === 'bigoti' ? 0.32 * ss(0.75, 1, t) : 0), [b, e] = surf(x, y, 0.16 + 0.12 * Math.sin(t * 3)); p.push(...b); n.push(...e); } flocs.push({ p, n, ample: 0.62 * k, gruix: 0.36, to: r(), capa: 0.95 - 0.12 * j }); } else o.push(acaba(malla((x, y, z) => talla(cap.base(x, y, z) - 0.17, -Math.min(M(x, y, z), y - my), 0.12), [-2.4 * w, my, 1], [2.4 * w, my + 1.6, cap.c + 1], 0.13)));
  if (flocs.length) o.push(tires(flocs, 8)); return o;
}

/** Punt de la superfície en una direcció */
function surt(f: Sdf, d: V3): V3 { let q = 7; for (let i = 0; i < 50; i++) { const e = f(d[0] * q, d[1] * q, d[2] * q); q -= e * 0.8; if (Math.abs(e) < 0.002) break; } return [d[0] * q, d[1] * q, d[2] * q]; }
/** Dona a una malla llisa els mateixos atributs que tenen els flocs */
function acaba(g: T.BufferGeometry): T.BufferGeometry { const P = g.attributes.position!, N = g.attributes.normal!, n = P.count, t = new Float32Array(n * 3), f = new Float32Array(n * 3), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), d = -y; let a = -d * x, b = -1 - d * y, c = -d * z; const l = Math.hypot(a, b, c); if (l < 0.2) { a = 0; b = 0; c = 1; } else { a /= l; b /= l; c /= l; } t[i * 3] = a; t[i * 3 + 1] = b; t[i * 3 + 2] = c; f[i * 3] = 0.4; f[i * 3 + 1] = 0.7; f[i * 3 + 2] = 0.6; u[i * 2] = -1; u[i * 2 + 1] = 0; } g.setAttribute('tang', new T.BufferAttribute(t, 3)); g.setAttribute('fil', new T.BufferAttribute(f, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; }
/** De flocs a triangles: cada floc és un tub ovalat que creix de pressa i acaba en punxa */
function tires(L: Floc[], seg: number): T.BufferGeometry {
  const m = 8, V = L.length * (seg + 1) * (m + 1), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), tan = new Float32Array(V * 3), fil = new Float32Array(V * 3), uv = new Float32Array(V * 2), idx: number[] = []; let v = 0; const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
  for (const b of L) {
    const n = b.p.length / 3, k0 = v, px = b.punxa ?? 0;
    for (let i = 0; i <= seg; i++) {
      const s = i / seg, q = s * (n - 1), j = Math.min(n - 2, Math.floor(q)), f = q - j, A = (a: number[], c: number) => mix(a[j * 3 + c]!, a[j * 3 + 3 + c]!, f), a0 = Math.max(0, j - (f < 0.5 ? 1 : 0)), a1 = Math.min(n - 1, a0 + 2);
      Y.set(b.p[a1 * 3]! - b.p[a0 * 3]!, b.p[a1 * 3 + 1]! - b.p[a0 * 3 + 1]!, b.p[a1 * 3 + 2]! - b.p[a0 * 3 + 2]!).normalize(); Z.set(A(b.n, 0), A(b.n, 1), A(b.n, 2)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z);
      const i0 = b.inici ?? 0.3, pf = (i0 + (1 - i0) * ss(0, 0.32, s)) * Math.max(0.03, (1 - Math.max(0, (s - 0.3) / 0.7) ** 1.5 * (1 - px))), w = (b.ample / 2) * pf, h = (b.gruix / 2) * (0.35 + 0.65 * pf) * Math.min(1, pf * 3);
      for (let k = 0; k <= m; k++) { const t = (k / m) * Math.PI * 2, c = Math.cos(t), e = Math.sin(t), a = v * 3; for (let d = 0; d < 3; d++) { const x = X.getComponent(d), z = Z.getComponent(d); pos[a + d] = A(b.p, d) + x * c * w + z * (e * h - (1 - Math.abs(c)) * 0 - c * c * h * 0.55); nor[a + d] = x * c * 0.75 + z * (e >= 0 ? 0.45 + e : e); tan[a + d] = Y.getComponent(d); } const l = Math.hypot(nor[a]!, nor[a + 1]!, nor[a + 2]!) || 1; nor[a]! /= l; nor[a + 1]! /= l; nor[a + 2]! /= l; fil[a] = b.to; fil[a + 1] = b.capa; fil[a + 2] = s; uv[v * 2] = (c + 1) / 2; uv[v * 2 + 1] = s; v++; }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < m; k++) { const a = k0 + i * (m + 1) + k; idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('tang', new T.BufferAttribute(tan, 3)); g.setAttribute('fil', new T.BufferAttribute(fil, 3)); g.setIndex(idx); return g;
}

/** La llum resbala al llarg del cabell, i cada floc porta els seus solcs. A les bases, un gra fi en lloc de solcs. */
export function materialCabell(uCab: { value: T.Color }): T.MeshPhysicalMaterial {
  const m = new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.62, side: T.DoubleSide, envMapIntensity: 0.8, sheen: 0.25, sheenRoughness: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCab = uCab;
    s.vertexShader = 'attribute vec3 tang; attribute vec3 fil; varying vec3 vTang; varying vec3 vFil; varying vec2 vF; varying vec3 vRep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFil = fil; vF = uv; vRep = position; vTang = normalMatrix * tang;');
    s.fragmentShader = 'uniform vec3 uCab; varying vec3 vTang; varying vec3 vFil; varying vec2 vF; varying vec3 vRep; float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); } float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }\n' + s.fragmentShader
      .replace('#include <map_fragment>', `float so; if (vF.x < 0.) so = ns(vec3(vRep.xz * 9., vRep.y * 5.)) * .6 + ns(vRep * 21.) * .4; else { float q = vF.x * 5. + vFil.x * 3.; so = .5 + .5 * sin(q * 6.2832 + sin(vF.y * 5. + vFil.x * 9.) * .7); so = mix(.62, so, clamp(1.4 - fwidth(q) * 2.5, 0., 1.)); }
        float fons = mix(.62, 1., smoothstep(0., .4, vFil.z)) * mix(.7, 1., smoothstep(.3, .9, vFil.y)); diffuseColor.rgb = uCab * (.80 + .30 * so) * (.88 + .26 * vFil.x) * fons * (1. + .16 * vFil.z);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 tf = normalize(vTang); vec3 t1 = normalize(tf + normal * ((so - .5) * .2 + .02)); vec3 hc; float a1, ll;
        #pragma unroll_loop_start
        for (int i = 0; i < NUM_DIR_LIGHTS; i ++) { hc = normalize(directionalLights[i].direction + geometryViewDir); a1 = dot(t1, hc); ll = smoothstep(-.1, .6, dot(normal, directionalLights[i].direction)); reflectedLight.directSpecular += directionalLights[i].color * ll * fons * (vec3(.016) * pow(max(0., 1. - a1 * a1), 46.) + (uCab * .5 + .01) * pow(max(0., 1. - a1 * a1), 12.) * .32); }
        #pragma unroll_loop_end
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'flocs1'; return m;
}
