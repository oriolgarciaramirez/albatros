import * as T from 'three';
import type { TipusPal } from '../tipus';
import { COLORS_PAL, type ColorsPal } from '../lib/colorsPal';
import { teixit } from './materials';

/** Llargades habituals, en dm. Només serveixen per dibuixar */
export const LLARG: Record<TipusPal, number> = { driver: 11.4, fusta: 10.8, hibrid: 10.1, ferro: 9.4, wedge: 8.9, putter: 8.7 };
export const LIE: Record<TipusPal, number> = { driver: 57, fusta: 57.5, hibrid: 59, ferro: 61.5, wedge: 64, putter: 70 };
const cau = new Map<string, T.BufferGeometry>();
const geo = (k: string, f: () => T.BufferGeometry) => { let g = cau.get(k); if (!g) { g = f(); cau.set(k, g); } return g; };

/** Cap de fusta: corona arrodonida, cara plana amb una mica de bombat, sola i faldilla. Cada zona porta el seu material: 0 corona, 1 cara, 2 sola. */
function capFusta(mida: number, estret = 1): T.BufferGeometry {
  const g = new T.SphereGeometry(1, 56, 34).toNonIndexed(), p = g.attributes.position!, v = new T.Vector3(), CARA = 0.6;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const cx = x;
    // La part del davant s'aplana i queda una cara amb bombat de costat i d'alt a baix
    if (cx > CARA) { const k = 1 / Math.max(0.3, Math.hypot(y, z)) * 0.8; y *= Math.min(1, 0.72 + (1 - cx) * 0.7) * (k > 0 ? 1 : 1); x = CARA + 0.075 * (1 - (y * y * 1.6 + z * z * 0.7)); } else if (cx < 0) x *= 1.1;
    const dalt = y > 0; y = dalt ? y * (0.56 - 0.12 * suau(0.2, -1, x)) : Math.max(y * 0.62, -0.33 + 0.12 * (x * x * 0.8 + z * z)); z *= 1.08 - 0.14 * Math.max(0, -x);
    v.set(x * 0.62 * mida * estret, y * 0.64 * mida, z * 0.6 * mida); p.setXYZ(i, v.x, v.y, v.z);
  }
  const s = new T.SphereGeometry(1, 56, 34).toNonIndexed().attributes.position!, zones: number[] = []; for (let k = 0; k < p.count; k += 3) { const cx = (s.getX(k) + s.getX(k + 1) + s.getX(k + 2)) / 3, cy = (s.getY(k) + s.getY(k + 1) + s.getY(k + 2)) / 3; zones.push(cx > 0.66 && Math.abs(cy) < 0.72 ? 1 : cy > -0.06 ? 0 : 2); }
  // Normals suaus: es calculen amb els punts compartits
  const n = new Map<string, T.Vector3>(), clau = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(); for (let k = 0; k < p.count; k += 3) { A.fromBufferAttribute(p, k); B.fromBufferAttribute(p, k + 1); C.fromBufferAttribute(p, k + 2); const f = B.clone().sub(A).cross(C.clone().sub(A)); for (let j = 0; j < 3; j++) { const q = clau(k + j) + (zones[k / 3] === 1 ? 'c' : ''); (n.get(q) ?? n.set(q, new T.Vector3()).get(q)!).add(f); } }
  const N = g.attributes.normal!, uv = g.attributes.uv!; for (let i = 0; i < p.count; i++) { const f = n.get(clau(i) + (zones[Math.floor(i / 3)] === 1 ? 'c' : ''))!.clone().normalize(); N.setXYZ(i, f.x, f.y, f.z); if (zones[Math.floor(i / 3)] === 1) uv.setXY(i, p.getZ(i) / (mida * 0.5) + 0.5, p.getY(i) / (mida * 0.5) + 0.5); else uv.setXY(i, p.getX(i) * 1.6, p.getZ(i) * 1.6); }
  return perZones(g, zones);
}
const suau = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function perZones(g: T.BufferGeometry, zones: number[]): T.BufferGeometry { const ordre = zones.map((q, i) => ({ q, i })).sort((a, b) => a.q - b.q), I: number[] = []; g.clearGroups(); let ini = 0; for (const q of [0, 1, 2]) { const l = ordre.filter((x) => x.q === q); l.forEach(({ i }) => I.push(i * 3, i * 3 + 1, i * 3 + 2)); g.addGroup(ini, l.length * 3, q); ini += l.length * 3; } g.setIndex(I); return g; }

/** Perfil d'un ferro vist des de la cara: taló a l'esquerra, punta a la dreta. */
function perfilFerro(ample: number, marge = 0): T.Shape {
  const s = new T.Shape(), m = marge; s.moveTo(0.02 + m, 0.03 + m); s.quadraticCurveTo(0.3, -0.015 + m, 0.6 - m, 0.005 + m); s.quadraticCurveTo(0.8 - m, 0.02 + m, 0.825 - m, 0.2); s.quadraticCurveTo(0.845 - m, ample - 0.03 - m, 0.7 - m * 0.6, ample - m); s.quadraticCurveTo(0.58, ample + 0.005 - m, 0.14 + m, 0.31 - m * 0.6); s.quadraticCurveTo(0.05 + m, 0.27 - m * 0.5, 0.02 + m, 0.2); s.lineTo(0.02 + m, 0.03 + m); return s;
}
/** Fulla amb sola ampla que s'aprima cap amunt. La cara queda a x = 0,04 */
function fulla(ample: number, sola: number): T.BufferGeometry {
  const g = new T.ExtrudeGeometry(perfilFerro(ample), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 5, curveSegments: 28, steps: 1 }), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i), x = p.getZ(i), e = sola * (1 - suau(-0.02, ample * 0.62, y)) + 0.012 * suau(ample * 0.7, ample, y); p.setXYZ(i, x > 0.03 ? 0.04 : x - 0.02 - e, y, z); }
  g.computeVertexNormals(); return g;
}
function plana(s: T.Shape, x: number): T.BufferGeometry { const g = new T.ShapeGeometry(s, 24), p = g.attributes.position!, u = g.attributes.uv!; for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i); u.setXY(i, z, y); p.setXYZ(i, x, y, z); } g.computeVertexNormals(); return g; }
export type Pal3D = { grup: T.Group; llarg: number; llenca: () => void };
/** Pal genèric, sense cap marca. El grip és a l'origen i la vara baixa per l'eix −Y. La cara mira a +X i la punta a +Z. */
export function creaPal(tipus: TipusPal, loft: number | null, colors: Partial<ColorsPal> = {}, /** Vara escurçada, per a les mans del golfista */ curt?: number): Pal3D {
  const c = { ...COLORS_PAL[tipus], ...colors }, g = new T.Group(), L = curt ?? LLARG[tipus] - (tipus === 'ferro' && loft ? (loft - 30) * 0.045 : tipus === 'fusta' && loft ? (loft - 15) * 0.06 : 0);
  const mats: { dispose(): void }[] = [], mat = (o: T.MeshPhysicalMaterialParameters) => { const m = new T.MeshPhysicalMaterial(o); mats.push(m); return m; }, tx = (...a: Parameters<typeof teixit>) => { const t = teixit(...a); mats.push(t); return t; };
  const metall = tipus === 'ferro' || tipus === 'wedge' || tipus === 'putter', posa = (q: T.BufferGeometry, m: T.Material, y = 0) => { const x = new T.Mesh(q, m); x.position.y = y; x.castShadow = true; g.add(x); return x; };
  const negre = mat({ color: '#141617', roughness: 0.35, clearcoat: 0.6 });
  posa(geo('grip', () => new T.CylinderGeometry(0.118, 0.088, 2.6, 24, 14)), mat({ color: c.grip, roughness: 0.9, normalMap: tx('grip', 2, 4), normalScale: new T.Vector2(0.7, 0.7) }), -1.3);
  posa(geo('tap', () => new T.SphereGeometry(0.118, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1)), negre);
  posa(geo(`vara${L.toFixed(2)}`, () => new T.CylinderGeometry(0.072, 0.047, L - 2.85, 18)), mat({ color: c.vara, metalness: metall ? 1 : 0.25, roughness: metall ? 0.16 : 0.3, clearcoat: metall ? 0 : 0.8 }), -2.5 - (L - 2.85) / 2);
  // Graons de les vares d'acer, o franges en les de grafit
  for (let i = 0; i < (metall ? 7 : 2); i++) { const y = metall ? -3.4 - i * ((L - 5) / 7) : -2.9 - i * 0.16, R = 0.0735 - ((-y - 2.5) / (L - 2.85)) * 0.025, x = posa(geo('graó', () => new T.CylinderGeometry(1, 1, 1, 18)), metall ? mat({ color: c.vara, metalness: 1, roughness: 0.3 }) : mat({ color: '#d9dcdc', metalness: 0.4, roughness: 0.3 }), y); x.scale.set(R, metall ? 0.03 : 0.06, R); }
  posa(geo('virolla', () => new T.CylinderGeometry(0.05, 0.078, 0.2, 18)), negre, -L + 0.62);
  const cap = new T.Group(), inc = ((90 - LIE[tipus]) * Math.PI) / 180; cap.position.y = -L; cap.rotation.x = inc;
  const lo = ((loft ?? { driver: 10, fusta: 16, hibrid: 22, ferro: 32, wedge: 54, putter: 3 }[tipus]) * Math.PI) / 180, eix = new T.Vector3(0, Math.cos(inc), -Math.sin(inc));
  const afegeix = (q: T.BufferGeometry, m: T.Material | T.Material[], on: T.Object3D = cap) => { const x = new T.Mesh(q, m); x.castShadow = x.receiveShadow = true; on.add(x); return x; };
  /** Coll que surt del cap i segueix exactament l'eix de la vara */
  const coll = (r0: number, r1: number, l: number, m: T.Material, peu: T.Vector3) => { const p = eix.clone().multiplyScalar(l), x = afegeix(new T.TubeGeometry(new T.CatmullRomCurve3([p, eix.clone().multiplyScalar(l * 0.55), eix.clone().multiplyScalar(l * 0.22).lerp(peu, 0.25), peu]), 12, r0, 12), m), q = x.geometry.attributes.position!; for (let i = 0; i <= 12; i++) { const k = (r0 + (r1 - r0) * suau(0.45, 1, i / 12)) / r0, cc = new T.Vector3(); for (let j = 0; j < 12; j++) cc.add(new T.Vector3().fromBufferAttribute(q, i * 13 + j)); cc.divideScalar(12); for (let j = 0; j <= 12; j++) { const v = new T.Vector3().fromBufferAttribute(q, i * 13 + j).sub(cc).multiplyScalar(k).add(cc); q.setXYZ(i * 13 + j, v.x, v.y, v.z); } } x.geometry.computeVertexNormals(); mats.push(x.geometry); return x; };
  if (tipus === 'driver' || tipus === 'fusta' || tipus === 'hibrid') {
    const mida = { driver: 1, fusta: 0.8, hibrid: 0.66 }[tipus], corona = mat({ color: c.cap, metalness: 0.2, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, normalMap: tx('lona', 1.4), normalScale: new T.Vector2(0.1, 0.1) }), cara = mat({ color: '#8d9499', metalness: 0.9, roughness: 0.42, normalMap: tx('grip', 0.8, 0.5), normalScale: new T.Vector2(0.35, 0.35) }), sola = mat({ color: '#2a2e31', metalness: 0.75, roughness: 0.34 });
    const m = afegeix(geo(`fusta${mida}`, () => capFusta(mida, tipus === 'hibrid' ? 0.72 : 1)), [corona, cara, sola]); m.position.set(-0.1 * mida, 0.2 * mida, 0.42 * mida); m.rotation.z = lo * 0.35;
    coll(0.078, 0.15 * mida, 0.62, corona, new T.Vector3(-0.03, 0.2 * mida, 0.13 * mida));
    // Marca d'alineació i pes de la sola
    const a = afegeix(geo('alinea', () => new T.CapsuleGeometry(0.008, 0.07, 4, 8).rotateZ(Math.PI / 2)), mat({ color: '#f2f4f0', roughness: 0.4 }), m); a.position.set(0.3 * mida * (tipus === 'hibrid' ? 0.72 : 1), 0.262 * mida, 0); a.rotation.z = -0.3; const w = afegeix(geo('pes', () => new T.CylinderGeometry(0.07, 0.07, 0.02, 24)), mat({ color: '#c8a24a', metalness: 1, roughness: 0.3 }), m); w.position.set(-0.42 * mida * (tipus === 'hibrid' ? 0.72 : 1), -0.165 * mida, 0); w.rotation.z = 0.35;
  } else if (tipus === 'putter') {
    const cos = mat({ color: c.cap, metalness: 0.9, roughness: 0.34 }), m = afegeix(geo('putter', () => { const s = new T.Shape(); s.moveTo(0.12, -0.5); s.lineTo(0.12, 0.5); s.lineTo(-0.02, 0.5); s.absarc(-0.02, 0, 0.5, Math.PI / 2, (3 * Math.PI) / 2, false); s.lineTo(0.12, -0.5); const f = new T.Path(); f.absarc(-0.28, 0.24, 0.1, 0, 6.283, true); const f2 = new T.Path(); f2.absarc(-0.28, -0.24, 0.1, 0, 6.283, true); s.holes.push(f, f2); return new T.ExtrudeGeometry(s, { depth: 0.19, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 5, curveSegments: 40 }).rotateX(-Math.PI / 2); }), cos); m.position.set(0, 0.025, 0.36);
    const cara = afegeix(geo('insert', () => new T.BoxGeometry(0.012, 0.13, 0.62)), mat({ color: '#e9ebe8', roughness: 0.55, normalMap: tx('grip', 5, 1), normalScale: new T.Vector2(0.5, 0.5) })); cara.position.set(0.145, 0.12, 0.36);
    for (const z of [-0.045, 0, 0.045]) { const l = afegeix(geo('linia', () => new T.BoxGeometry(0.42, 0.006, 0.012)), mat({ color: z ? '#f5f5f0' : '#e24a2d', roughness: 0.5 })); l.position.set(-0.14, 0.24, 0.36 + z); }
    coll(0.052, 0.06, 0.62, cos, new T.Vector3(0.06, 0.2, 0.12));
  } else {
    const w = tipus === 'wedge', am = w ? 0.63 : 0.56, k = w ? 'w' : 'f', acer = mat({ color: c.cap, metalness: 1, roughness: w ? 0.36 : 0.2 }), cara = mat({ color: new T.Color(c.cap).multiplyScalar(0.86), metalness: 0.9, roughness: 0.5, normalMap: tx('feltre', 3), normalScale: new T.Vector2(0.18, 0.18) }), dins = mat({ color: '#2b3033', metalness: 0.6, roughness: 0.5 }), p = new T.Group(); p.rotation.z = lo * 0.92; cap.add(p);
    afegeix(geo(`fulla${k}`, () => fulla(am, w ? 0.13 : 0.1)), acer, p); afegeix(geo(`cara${k}`, () => plana(perfilFerro(am, 0.035), 0.0425)), cara, p);
    // Cavitat del darrere, i línies de la cara
    if (!w) { const q = afegeix(geo('cavitat', () => { const s = perfilFerro(am, 0.1); return plana(s, 0).rotateY(0); }), dins, p); q.position.set(-0.034, 0.055, 0.01); q.scale.set(1, 0.82, 0.94); (q.material as T.MeshPhysicalMaterial).side = T.DoubleSide; const b = afegeix(geo('barra', () => new T.BoxGeometry(0.02, 0.035, 0.4)), acer, p); b.position.set(-0.045, 0.24, 0.42); }
    const rr = mat({ color: '#3c4144', metalness: 0.6, roughness: 0.6 }); for (let i = 0; i < 10; i++) { const b = afegeix(geo('ranura', () => new T.BoxGeometry(0.004, 0.0075, 1)), rr, p), y = 0.075 + i * (w ? 0.04 : 0.034), z1 = 0.7; b.scale.z = Math.min(0.46, 0.34 + i * 0.012); b.position.set(0.0435, y, z1 - b.scale.z / 2 - 0.01); }
    coll(0.072, 0.075, 0.6, acer, new T.Vector3(0, 0.12, 0.09));
  }
  g.add(cap);
  return { grup: g, llarg: L, llenca: () => mats.forEach((m) => m.dispose()) };
}
