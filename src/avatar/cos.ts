import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Avatar } from '../tipus';
import { creaBarba, creaCabell, materialCabell } from './cabell';
import { creaBarret, creaCap, creaFaccions, creaUlleres } from './cap';
import { teixit } from './materials';
import { capsula, ellipsoide, malla, mix, ss, talla, uneix, type Sdf, type V3 } from './sdf';

/**
 * El golfista: un personatge estilitzat de disseny propi, amb el cap gran, el cos compacte i cada tret per separat. Tot surt de
 * fórmules (`sdf.ts`) i de les peces triades, sense baixar cap model. Unitats: l'espatlla és sempre a 14, com espera `swing.ts`.
 */
export type Cos = {
  grup: T.Group; ossos: Record<string, T.Bone>; repos: Record<string, T.Vector3>;
  f: { meta: { cap: { centre: V3; mig: number; alt: number }; grip: { c: V3; eix: V3 }[] } }; llenca: () => void;
  /** Canvia només els colors: cap malla no es torna a fer */ pinta: (a: Avatar) => void;
  /** Cap on miren els ulls, en radians: costat (positiu, cap a +X) i alçada */ mirada: (costat: number, alt: number) => void;
  /** Mà esquerra: 0 agafa el pal i 1 penja oberta. La dreta sempre agafa. */ mans: (relax: number) => void;
  /** 0 a 1: parpelles tancades i somriure */ cara: (tanca: number, somriu: number) => void;
  /** Deixa caure la cua segons la gravetat. Es crida amb la postura ja posada */ penja: () => void;
};
const N3 = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, creu = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mes = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Ossos en repòs. L'espatlla queda fixa: l'alçada allarga o escurça les cames i el tronc de sota */
export function ossosDe(a: Pick<Avatar, 'pes' | 'alt'>): { noms: string[]; pare: number[]; j: Record<string, V3>; ma: { f: V3; eix: V3; p: V3; c: V3 } } {
  const w = 1 + (a.pes > 0 ? 0.2 : 0.13) * a.pes, d1 = N3([0.62, -0.78, 0]), d2 = N3([0.5, -0.48, 0.71]), hip = 7.7 + 0.35 * a.alt, bra: V3 = [2.35 * w, 13.75, 0.1], colze = mes(bra, d1, 2.7), ma = mes(colze, d2, 2.55), canell = mes(colze, d2, 1.3);
  const eix0: V3 = [-0.385, 0.446, 0.808], k = eix0[0] * d2[0] + eix0[1] * d2[1] + eix0[2] * d2[2], eix = N3(mes(eix0, d2, -k)), p = creu(d2, eix);
  const L: Record<string, V3> = { arrel: [0, 8.3, 0], col1: [0, 9.2, 0], col2: [0, 10.7, 0], col3: [0, 12.3, 0], coll: [0, 14.7, 0.1], cap: [0, 15.2, 0.15], 'clav.L': [0.4, 13.8, 0.1], 'bra.L': bra, 'avant.L': colze, 'canell.L': canell, 'ma.L': ma, 'cuixa.L': [1.2 * w, hip, 0], 'cama.L': [1.42 * w, 4.45, 0.12], 'peu.L': [1.62 * w, 1.35, 0], 'puntera.L': [1.68 * w, 0.4, 1.35] };
  const noms = ['arrel', 'col1', 'col2', 'col3', 'coll', 'cap', ...['L', 'R'].flatMap((s) => ['clav', 'bra', 'avant', 'canell', 'ma', 'cuixa', 'cama', 'peu', 'puntera'].map((n) => `${n}.${s}`))], P: Record<string, string> = { col1: 'arrel', col2: 'col1', col3: 'col2', coll: 'col3', cap: 'coll', clav: 'col3', bra: 'clav', avant: 'bra', canell: 'avant', ma: 'canell', cuixa: 'arrel', cama: 'cuixa', peu: 'cama', puntera: 'peu' };
  const j: Record<string, V3> = {}; for (const n of noms) { const q = L[n] ?? L[n.replace('.R', '.L')]!; j[n] = n.endsWith('.R') ? [-q[0], q[1], q[2]] : q; }
  const pare = noms.map((n) => { const [b, s] = n.split('.') as [string, string?], q = P[b]; if (!q) return -1; return noms.indexOf(noms.includes(q) ? q : `${q}.${s}`); }); return { noms, pare, j, ma: { f: d2, eix, p, c: mes(mes(ma, d2, 0.95), p, 0.35) } };
}

/** Cada volum es calcula un sol cop per combinació: en canviar els ulls no es torna a fer el cos. Se'n guarden els últims. */
const cau = new Map<string, T.BufferGeometry>();
const desa = (clau: unknown[], f: () => T.BufferGeometry) => { const k = JSON.stringify(clau); let g = cau.get(k); if (g) cau.delete(k); else g = f(); cau.set(k, g); if (cau.size > 60) cau.delete(cau.keys().next().value!); return g; };
const pels = new Map<string, ReturnType<typeof creaCabell>>(), barbes = new Map<string, T.BufferGeometry[]>();
/** Deixa respirar la pantalla entre peça i peça */
const respira = () => new Promise<void>((ok) => { if (typeof MessageChannel === 'undefined') { setTimeout(ok, 0); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
/** Pesos d'un punt: parelles d'os i pes */
type Pes = (x: number, y: number, z: number) => [string, number][];
export async function creaCos(a: Avatar): Promise<Cos> {
  const grup = new T.Group(), llença: { dispose(): void }[] = [], reg = <X extends { dispose(): void }>(x: X) => { llença.push(x); return x; }, { noms, pare, j, ma } = ossosDe(a), w = 1 + (a.pes > 0 ? 0.2 : 0.13) * a.pes, dona = a.sexe === 'd', KC = [a.sexe, a.pes, a.alt], M0 = (n: string, ...q: Parameters<typeof malla>) => desa([n, KC], () => malla(...q));
  const os = noms.map((n, i) => { const b = new T.Bone(), q = pare[i]! < 0 ? [0, 0, 0] : j[noms[pare[i]!]!]!, p = j[n]!; b.name = n; b.position.set(p[0] - q[0]!, p[1] - q[1]!, p[2] - q[2]!); return b; }); os.forEach((b, i) => { if (pare[i]! >= 0) os[pare[i]!]!.add(b); }); grup.add(os[0]!); grup.updateMatrixWorld(true);
  const esq = reg(new T.Skeleton(os)), ossos = Object.fromEntries(os.map((b) => [b.name, b])), repos = Object.fromEntries(noms.map((n) => [n, new T.Vector3(...j[n]!)]));
  const mat = (color: string, o: T.MeshPhysicalMaterialParameters = {}) => reg(new T.MeshPhysicalMaterial({ color, roughness: 0.6, ...o })), tex = (...q: Parameters<typeof teixit>) => reg(teixit(...q)), C = (c: string) => new T.Color(c);
  const pell = mat(a.pell, { roughness: 0.58, sheen: 0.35, sheenRoughness: 0.55, specularIntensity: 0.55, clearcoat: 0.06, clearcoatRoughness: 0.6 }), polo = mat(a.colors.polo, { roughness: 0.86, normalMap: tex('pique', 1), normalScale: new T.Vector2(0.24, 0.24), sheen: 0.5, sheenRoughness: 0.6 }), coll = mat(a.colors.coll, { roughness: 0.86, sheen: 0.5, sheenRoughness: 0.6 }), pant = mat(a.colors.pantalo, { roughness: 0.88, normalMap: tex('sarja', 1.5), normalScale: new T.Vector2(0.08, 0.08), sheen: 0.3 }), sab = mat(a.colors.sabata, { roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.35 }), sola = mat(a.colors.sola, { roughness: 0.8 }), guant = mat(a.colors.guant, { roughness: 0.66, sheen: 0.3 }), cinturo = mat(a.colors.cinturo, { roughness: 0.5, clearcoat: 0.25 }), metall = mat('#d9dcdc', { metalness: 1, roughness: 0.28 }), boto = mat('#f4f1ea', { roughness: 0.4 });
  const pinta0 = (g: T.BufferGeometry, m: T.Material, f: Pes) => { const p = g.attributes.position!, si = new Uint8Array(p.count * 4), sw = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const l = f(p.getX(i), p.getY(i), p.getZ(i)).filter((q) => q[1] > 0.002).sort((x, y) => y[1] - x[1]).slice(0, 4), s = l.reduce((t, q) => t + q[1], 0); l.forEach((q, k) => { si[i * 4 + k] = noms.indexOf(q[0]); sw[i * 4 + k] = q[1] / s; }); } g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); const x = new T.SkinnedMesh(reg(g), m); x.bind(esq, new T.Matrix4()); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; grup.add(x); return x; };
  const rigid = (o: T.Object3D, on: string, ombra = true) => { o.position.sub(repos[on]!); ossos[on]!.add(o); o.traverse((x) => { if (x instanceof T.Mesh) { x.castShadow = ombra && x.material !== undefined && !(x.material as T.Material).transparent; x.receiveShadow = true; reg(x.geometry as T.BufferGeometry); } }); return o; };

  // Tronc: pit, panxa i mànigues foses en una sola peça
  const B = j['bra.L']!, dB = N3(mes(j['avant.L']!, B, -1)), pit = 2.55 * w * (dona ? 0.93 : 1), pan = (dona ? 2.0 : 2.3) * (w + (a.pes > 0 ? 0.1 * a.pes : 0)), fons = 1.75 * (1 + 0.24 * Math.max(0, a.pes) + 0.08 * Math.min(0, a.pes)), maniga = mes(B, dB, 1.55), CINT = 8.75;
  const tronc: Sdf = (x, y, z) => { let d = uneix(ellipsoide(x, y, z, [0, 12.1, 0.02], [pit, 2.7, fons * 0.98], 2.3), ellipsoide(x, y, z, [0, 9.7, 0.08], [pan, 2.5, fons], 2.3), 1.6); if (dona) d = uneix(d, ellipsoide(Math.abs(x), y, z, [0.95, 11.9, fons * 0.62], [0.95, 0.85, 0.75]), 0.9); return uneix(d, capsula(Math.abs(x), y, z, [0, 13.55, 0], [B[0] * 0.8, 13.5, 0.05], 1.05), 0.8); };
  const samarreta: Sdf = (x, y, z) => { const X = Math.abs(x), t = (X - maniga[0]) * dB[0] + (y - maniga[1]) * dB[1] + (z - maniga[2]) * dB[2]; let d = uneix(tronc(x, y, z), talla(capsula(X, y, z, mes(B, dB, -0.4), mes(B, dB, 2.2), 1.06, 1.1), t, 0.12), 0.6); d += 0.035 * Math.sin(y * 3.1 + x * 0.9) * ss(10.8, 9.2, y); d -= 0.16 * ss(10.6, 9.4, y); return talla(d, CINT + 0.12 - y, 0.4); };
  const braç = (x: number, y: number, z: number): [string, number][] => { const s = x > 0 ? 'L' : 'R', X = Math.abs(x), u = (X - B[0]) * dB[0] + (y - B[1]) * dB[1] + (z - B[2]) * dB[2], r = Math.hypot(X - B[0] - dB[0] * u, y - B[1] - dB[1] * u, z - B[2] - dB[2] * u), k = ss(-0.95, 0.75, u) * ss(B[0] * 0.45, B[0] * 0.95, X) * ss(1.95, 1.2, r); return [[`bra.${s}`, k], [`clav.${s}`, (1 - k) * ss(0.6, 2.2, X) * ss(12, 13.6, y) * 0.7]]; };
  pinta0(M0('samarreta', samarreta, [-6.2, 8.3, -3.6], [6.2, 15.2, 3.9], 0.24, 0.42), polo, (x, y, z) => { const l = braç(x, y, z), r = 1 - l[0]![1] - l[1]![1], a1 = ss(8.4, 9.8, y), a2 = ss(9.8, 11.4, y), a3 = ss(11.2, 12.9, y); return [...l, ['arrel', r * (1 - a1)], ['col1', r * (a1 - a2)], ['col2', r * (a2 - a3)], ['col3', r * a3]]; });
  // Coll del polo, tapeta i botons
  const COL = 14.62, coll3: Pes = () => [['col3', 0.75], ['coll', 0.25]];
  pinta0(M0('coll', (x, y, z) => { const r = Math.hypot(x, (z - 0.12) * 1.06), R = mix(1.98, 1.42, ss(COL - 0.75, COL + 0.35, y)), d = Math.max(Math.abs(r - R) - 0.13, Math.abs(y - COL + 0.12) - 0.62 - 0.22 * ss(0.4, 1, z / (r + 0.01))) * 0.85; return z > 0 ? talla(d, -(Math.abs(x) - 0.1 - Math.max(0, COL + 0.3 - y) * 0.42) * 0.9, 0.1) : d; }, [-2.6, 13.4, -2.4], [2.6, 15.5, 2.7], 0.115), coll, coll3);
  const zPit = (y: number) => { let z = 4; for (let i = 0; i < 40; i++) z -= samarreta(0, y, z) * 0.8; return z; };
  pinta0(M0('tapeta', (x, y, z) => Math.max(Math.abs(samarreta(x, y, z) - 0.03) - 0.09, Math.abs(x) - 0.27, Math.abs(y - 12.95) - 0.95, -z), [-0.6, 11.7, 0.8], [0.6, 14.2, 3.2], 0.1), coll, () => [['col3', 1]]);
  for (const y of [13.35, 12.55]) { const m = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.08, 16), boto); m.rotation.x = Math.PI / 2 - 0.12; m.position.set(0, y, zPit(y) + 0.09); rigid(m, 'col3'); }
  await respira();
  // Pantalons, cinturó i sabates
  const cu = j['cuixa.L']!, ca = j['cama.L']!, pe = j['peu.L']!, malucs = (x: number, y: number, z: number) => ellipsoide(x, y, z, [0, 8.1, 0.03], [pan * 0.985, 1.9, fons * 0.97], 2.3);
  pinta0(M0('pantalo', (x, y, z) => { const X = Math.abs(x); let d = uneix(capsula(X, y, z, cu, ca, 1.22 * w, 1.06 * w), capsula(X, y, z, ca, [pe[0], 0.6, 0.02], 1.06 * w, 0.95 * w), 0.4); d = uneix(d, malucs(x, y, z), 0.7); d += 0.05 * Math.sin(y * 4.2) * ss(2.9, 1.6, y); return talla(talla(d, 1.02 - y, 0.12), y - CINT + 0.02, 0.1); }, [-4.6, 0.8, -3.4], [4.6, 9.1, 3.4], 0.26, 0.42), pant, (x, y) => { const s = x > 0 ? 'L' : 'R', h = ss(8.4, 6.9, y - 0.35 * Math.abs(x) + 0.3), g = ss(5.2, 3.7, y); return [['arrel', 1 - h], [`cuixa.${s}`, h * (1 - g)], [`cama.${s}`, h * g]]; });
  const cin: Pes = (_x, y) => [['arrel', 1 - ss(8.4, 9.8, y)], ['col1', ss(8.4, 9.8, y)]];
  pinta0(M0('cinturo', (x, y, z) => talla(Math.min(tronc(x, y, z), malucs(x, y, z)) - 0.1, Math.abs(y - CINT) - 0.25, 0.08), [-4.4, 8.3, -3.2], [4.4, 9.2, 3.4], 0.17), cinturo, cin);
  { const g = new T.Mesh(new T.TorusGeometry(0.3, 0.07, 6, 4, Math.PI * 2), metall); let z = 4; for (let i = 0; i < 40; i++) z -= (Math.min(tronc(0, CINT, z), malucs(0, CINT, z)) - 0.1) * 0.8; g.rotation.z = Math.PI / 4; g.position.set(0, CINT, z + 0.04); g.scale.set(1, 1, 0.8); rigid(g, 'arrel'); }
  const peu: Pes = (x, _y, z) => { const s = x > 0 ? 'L' : 'R', t = ss(0.9, 1.7, z); return [[`peu.${s}`, 1 - t], [`puntera.${s}`, t]]; }, sx = pe[0] + 0.05, forma: Sdf = (x, y, z) => { const X = Math.abs(x); return uneix(ellipsoide(X, y, z, [sx, 0.62, 0.95], [1.02, 0.72, 1.45], 2.5), ellipsoide(X, y, z, [sx, 0.85, -0.25], [0.93, 0.95, 1.05], 2.4), 0.5); };
  pinta0(M0('sabata', (x, y, z) => talla(forma(x, y, z), 0.26 - y, 0.06), [-4, 0, -1.7], [4, 2.1, 2.9], 0.18), sab, peu); pinta0(M0('sola', (x, y, z) => talla(talla(forma(x, 0.55, z) - 0.09, y - 0.3, 0.08), 0.02 - y, 0.05), [-4, -0.2, -1.8], [4, 0.6, 3], 0.17), sola, peu);
  { const S = [-0.05, 0.25, 0.55]; for (const s of [1, -1]) for (const q of S) { let y = 2; for (let i = 0; i < 30; i++) y -= forma(sx, y, q + 0.55) * 0.8; const m = new T.Mesh(new T.CapsuleGeometry(0.055, 0.5, 4, 8), sola); m.rotation.z = Math.PI / 2; m.position.set(s * sx, y + 0.03, q + 0.55); rigid(m, `peu.${s > 0 ? 'L' : 'R'}`); } }
  await respira();
  // Braços i mans
  const E = j['avant.L']!, M = j['ma.L']!, dE = N3(mes(M, E, -1));
  pinta0(M0('bracos', (x, y, z) => { const X = Math.abs(x); return uneix(capsula(X, y, z, mes(B, dB, 0.6), E, 0.78, 0.68), capsula(X, y, z, E, mes(M, dE, 0.15), 0.68, 0.55), 0.18); }, [-7.2, 9.0, -1.2], [7.2, 14.4, 3.2], 0.2), pell, (x, y, z) => { const s = x > 0 ? 'L' : 'R', X = Math.abs(x), t = (X - E[0]) * dE[0] + (y - E[1]) * dE[1] + (z - E[2]) * dE[2], u = -((X - E[0]) * dB[0] + (y - E[1]) * dB[1] + (z - E[2]) * dB[2]), k = ss(-0.6, 0.6, (t - u) / 2 + 0.05), m = ss(0.9, 1.7, t), q = ss(2.0, 2.6, t); return [[`bra.${s}`, 1 - k], [`avant.${s}`, k * (1 - m)], [`canell.${s}`, k * m * (1 - q)], [`ma.${s}`, k * m * q]]; });
  const local = (P: V3, s: number): V3 => { const d: V3 = [P[0] * s - M[0], P[1] - M[1], P[2] - M[2]], q = (v: V3) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; return [q(ma.f), q(ma.eix), q(ma.p)]; };
  const DITS = [-0.72, -0.24, 0.24, 0.7], palmell = (u: number, v: number, q: number) => uneix(ellipsoide(u, v, q, [0.58, 0, -0.06], [0.82, 0.98, 0.42], 2.5), capsula(u, v, q, [-0.45, 0, 0], [0.35, 0, -0.02], 0.55, 0.52), 0.3);
  const puny = (u: number, v: number, q: number) => { let d = palmell(u, v, q); for (const [i, t] of DITS.entries()) { const k = i === 0 ? 0.92 : 1; let g = capsula(u, v, q, [1.12, t, -0.1], [1.5 * k, t, 0.22], 0.31, 0.3); g = Math.min(g, capsula(u, v, q, [1.5 * k, t, 0.22], [1.32 * k, t, 0.8], 0.3, 0.29)); g = Math.min(g, capsula(u, v, q, [1.32 * k, t, 0.8], [0.72, t, 0.86], 0.29, 0.26)); d = uneix(d, g, 0.1); } const p = Math.min(capsula(u, v, q, [0.2, 0.68, 0.18], [0.62, 1.12, 0.5], 0.36, 0.32), capsula(u, v, q, [0.62, 1.12, 0.5], [1.12, 1.22, 0.62], 0.32, 0.27)); return uneix(d, p, 0.16); };
  const oberta = (u: number, v: number, q: number) => { let d = palmell(u, v, q); for (const [i, t] of DITS.entries()) { const L = [0.82, 0.96, 1, 0.9][i]!, g = Math.min(capsula(u, v, q, [1.15, t, -0.08], [1.15 + 0.62 * L, t * 0.98, 0.1], 0.3, 0.28), capsula(u, v, q, [1.15 + 0.62 * L, t * 0.98, 0.1], [1.15 + 1.0 * L, t * 0.92, 0.42], 0.28, 0.25)); d = uneix(d, g, 0.09); } return uneix(d, capsula(u, v, q, [0.25, 0.75, 0.12], [0.98, 1.32, 0.42], 0.35, 0.27), 0.22); };
  const ferMa = (s: number, f: typeof puny, m: T.Material) => { const c: V3 = [s * (M[0] + ma.f[0] * 0.8), M[1] + ma.f[1] * 0.8, M[2] + ma.f[2] * 0.8], x = new T.Mesh(M0(`ma${s}${f === puny}`, (x1, y, z) => f(...local([x1, y, z], s)), mes(c, [-2.4, -2.4, -2.4]), mes(c, [2.4, 2.4, 2.4]), 0.13), m); rigid(x, s > 0 ? 'ma.L' : 'ma.R'); return x; };
  const mL = a.guant ? guant : pell, tancada = ferMa(1, puny, mL), penjant = ferMa(1, oberta, mL); ferMa(-1, puny, pell); penjant.visible = false;
  if (a.guant) { const g = new T.Mesh(M0('puny', (x, y, z) => { const [u, v, q] = local([x, y, z], 1); return Math.max(Math.abs(Math.hypot(v, q) - 0.6) - 0.09, Math.abs(u + 0.02) - 0.24); }, mes(M, [-1.2, -1.2, -1.2]), mes(M, [1.2, 1.2, 1.2]), 0.11), guant); rigid(g, 'ma.L'); }

  await respira();
  // Cap
  const cap = creaCap(a), CC: V3 = [0, 14.95 + cap.b, 0.35], gc = new T.Group(); gc.position.set(...CC);
  pinta0(M0('coll2', (x, y, z) => capsula(x, y, z, [0, 13.4, 0], [0, 16.4, 0.3], 1.32, 1.24), [-1.7, 13.2, -1.6], [1.7, 17, 1.9], 0.24), pell, (_x, y) => { const t = ss(13.6, 14.8, y), u = ss(14.8, 15.9, y); return [['col3', 1 - t], ['coll', t - u], ['cap', u]]; });
  const KF = [a.sexe, a.cara, a.nas], g = desa(['cap', KF], () => malla(cap.tot, [-cap.a - 1.1, -cap.b - 0.3, -cap.c - 0.4], [cap.a + 1.1, cap.b + 0.3, cap.c + 1.8], 0.19)).clone(), P = g.attributes.position!, tint = new Float32Array(P.count * 3), pc = reg(pell.clone()), uPel = { value: C(a.colorCabell) }, uClosca = { value: a.cabell === 'cap' ? 0 : 0.92 }, uBarba = { value: a.barba === 'cap' ? 0 : a.barba === 'ombra' ? 0.42 : 0.85 };
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), X = Math.abs(x); tint[i * 3] = ss(-0.12, 0.25, cap.closca(x, y, z)) * (X > cap.a * 1.0 ? 0 : 1); tint[i * 3 + 1] = ss(-0.1, a.barba === 'ombra' ? 0.6 : 0.2, cap.barba(x, y, z, a.barba === 'ombra' ? 'plena' : a.barba)); tint[i * 3 + 2] = Math.exp(-(((X - 2.35) / 0.95) ** 2) - ((y + 1.15) / 0.75) ** 2) * ss(0.5, 2, z) + 0.55 * Math.exp(-((X / 0.75) ** 2) - ((y + 0.95) / 0.6) ** 2) * ss(cap.c * 0.95, cap.c * 1.06, z) + 0.6 * ss(cap.a * 0.96, cap.a * 1.05, X); }
  g.setAttribute('tint', new T.BufferAttribute(tint, 3));
  pc.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uPel, uClosca, uBarba }); s.vertexShader = 'attribute vec3 tint; varying vec3 vTint; varying vec3 vRep;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint; vRep = position;'); s.fragmentShader = 'uniform vec3 uPel; uniform float uClosca, uBarba; varying vec3 vTint, vRep; float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }\n' + s.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, .66, .60), clamp(vTint.b, 0., 1.) * ${dona ? '.62' : '.42'}); float gra = .75 + .25 * hs(floor(vRep * 16.)); diffuseColor.rgb = mix(diffuseColor.rgb, uPel * .62, clamp(max(vTint.r * uClosca, vTint.g * uBarba) * gra, 0., .95));`); }; pc.customProgramCacheKey = () => `cappeca1${dona}`;
  const uCab = { value: C(a.colorCabell) }, cabell = reg(materialCabell(uCab)), faccions = creaFaccions(a, cap, reg), afegeix = (q: T.BufferGeometry, m: T.Material) => { const x = new T.Mesh(q, m); gc.add(x); return x; };
  afegeix(g, pc); const espatlles: Sdf = (x, y, z) => { const X = x + CC[0], Y = y + CC[1], Z = z + CC[2]; return Math.min(tronc(X, Y, Z), capsula(X, Y, Z, [-B[0], 13.7, 0.1], [B[0], 13.7, 0.1], 1.15), capsula(X, Y, Z, [0, 13.5, 0], [0, 15.8, 0.2], 1.5)) - 0.15; }, KP = JSON.stringify([KF, a.cabell, a.girat, a.barret === 'gorra', a.pes]), KB = JSON.stringify([KF, a.boca.y, a.boca.mida, a.barba, a.barbaMida]); await respira();
  let pel = pels.get(KP); if (!pel) { pel = creaCabell(a, cap, espatlles); if (pel.penja) { const [x, y, z] = pel.penja.eix; pel.penja.g.translate(-x, -y, -z); } pels.set(KP, pel); if (pels.size > 14) pels.delete(pels.keys().next().value!); } await respira(); let bar = barbes.get(KB); if (!bar) { bar = creaBarba(a, cap); barbes.set(KB, bar); if (barbes.size > 14) barbes.delete(barbes.keys().next().value!); }
  for (const q of [...pel.fix, ...bar]) afegeix(q, cabell); let cua: T.Group | null = null; if (pel.penja) { const [x, y, z] = pel.penja.eix; cua = new T.Group(); cua.position.set(x, y, z); cua.add(new T.Mesh(pel.penja.g, cabell)); gc.add(cua); }
  const telaB = mat(a.colors.barret, { side: T.DoubleSide, roughness: 0.84, normalMap: tex('sarja', 1.4), normalScale: new T.Vector2(0.22, 0.22), sheen: 0.4 }), foscB = mat('#000', { roughness: 0.9 });
  if (a.barret !== 'cap') gc.add(creaBarret(a, cap, telaB, foscB)); if (a.ulleres !== 'cap') gc.add(creaUlleres(a, cap, mat));
  ajunta(gc, cua);
  gc.traverse((x) => { if (x instanceof T.Mesh) x.castShadow = !(x.material as T.Material).transparent; }); rigid(gc, 'cap'); gc.add(faccions.grup); gc.traverse((x) => { if (x instanceof T.Mesh && (x.material as T.Material).transparent) x.castShadow = false; });

  const pinta = (b: Avatar) => {
    for (const m of [pell, pc]) { m.color.set(b.pell); m.sheenColor.set(b.pell).lerp(C('#ffb49c'), 0.35); } uPel.value.set(b.colorCabell); uCab.value.set(b.colorCabell); cabell.sheenColor.set(b.colorCabell).lerp(C('#fff'), 0.25); faccions.pinta(b); foscB.color.set(b.colors.barret).multiplyScalar(0.72);
    for (const [m, c] of [[polo, b.colors.polo], [pant, b.colors.pantalo], [coll, b.colors.coll], [telaB, b.colors.barret]] as const) { m.color.set(c); m.sheenColor.set(c).lerp(C('#fff'), 0.35); } coll.color.multiplyScalar(0.94); sab.color.set(b.colors.sabata); sola.color.set(b.colors.sola); guant.color.set(b.colors.guant); cinturo.color.set(b.colors.cinturo);
  };
  pinta(a); const Q = new T.Quaternion(), avall = new T.Vector3(), rq = new T.Quaternion();
  return { grup, ossos, repos, f: { meta: { cap: { centre: CC, mig: cap.b, alt: CC[1] + cap.b + 0.5 }, grip: [{ c: ma.c, eix: ma.eix }, { c: [-ma.c[0], ma.c[1], ma.c[2]], eix: [-ma.eix[0], ma.eix[1], ma.eix[2]] }] } }, pinta, mirada: faccions.mirada, cara: faccions.cara, mans: (r) => { penjant.visible = r > 0.5; tancada.visible = r <= 0.5; },
    penja: () => { if (!cua) return; Q.identity(); for (let o: T.Object3D | null = ossos.cap!; o && o !== grup; o = o.parent) Q.premultiply(o.quaternion); avall.set(0, -1, 0).applyQuaternion(Q.invert()); rq.setFromUnitVectors(new T.Vector3(0, -1, 0), avall); cua.quaternion.identity().slerp(rq, 0.72); }, llenca: () => llença.forEach((x) => x.dispose()) };
}

/** Ajunta les malles quietes del mateix material: menys dibuixos per imatge */
function ajunta(g: T.Group, menys: T.Object3D | null) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), lots = new Map<T.Material, T.Mesh[]>(); g.traverse((x) => { if (x instanceof T.Mesh && x.parent !== menys && !(x.material as T.Material).transparent) { const l = lots.get(x.material as T.Material); if (l) l.push(x); else lots.set(x.material as T.Material, [x]); } });
  for (const [m, l] of lots) { if (l.length < 2) continue; const comu = Object.keys(l[0]!.geometry.attributes).filter((k) => l.every((x) => x.geometry.attributes[k])), gs = l.map((x) => { const q = x.geometry.clone().applyMatrix4(inv.clone().multiply(x.matrixWorld)) as T.BufferGeometry; for (const k of Object.keys(q.attributes)) if (!comu.includes(k)) q.deleteAttribute(k); return q; }), u = mergeGeometries(gs); gs.forEach((q) => q.dispose()); if (!u) continue; l.forEach((x) => { x.removeFromParent(); x.geometry.dispose(); }); g.add(new T.Mesh(u, m)); }
}
