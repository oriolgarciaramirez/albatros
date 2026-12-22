import * as T from 'three';
import type { TipusPal } from '../tipus';

export type ColorsPal = { cap: string; vara: string; grip: string };
/** Llargades habituals, en dm. Només serveixen per dibuixar */
export const LLARG: Record<TipusPal, number> = { driver: 11.4, fusta: 10.8, hibrid: 10.1, ferro: 9.4, wedge: 8.9, putter: 8.7 };
export const LIE: Record<TipusPal, number> = { driver: 57, fusta: 57.5, hibrid: 59, ferro: 61.5, wedge: 64, putter: 70 };
export const COLORS_PAL: Record<TipusPal, ColorsPal> = {
  driver: { cap: '#16191c', vara: '#1c1f22', grip: '#1a1a1a' }, fusta: { cap: '#16191c', vara: '#1c1f22', grip: '#1a1a1a' }, hibrid: { cap: '#23282c', vara: '#1c1f22', grip: '#1a1a1a' },
  ferro: { cap: '#c4c9cd', vara: '#c2c6ca', grip: '#1a1a1a' }, wedge: { cap: '#a9afb4', vara: '#c2c6ca', grip: '#1a1a1a' }, putter: { cap: '#8f979d', vara: '#c2c6ca', grip: '#2a2a2a' },
};
const cau = new Map<string, T.BufferGeometry>();
const geo = (k: string, f: () => T.BufferGeometry) => { let g = cau.get(k); if (!g) { g = f(); cau.set(k, g); } return g; };

/** Cap de fusta genèric: pera arrodonida amb cara plana. */
function capFusta(mida: number): T.BufferGeometry {
  const g = new T.SphereGeometry(1, 48, 32), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // x: cap a l'objectiu; z: cap a la punta
    const cara = 0.62; x = x > cara ? cara + (x - cara) * 0.10 : x; if (x < 0) x *= 1.12;
    y = y > 0 ? y * (0.52 - 0.1 * Math.max(0, -x)) : Math.max(y * 0.6, -0.34 + 0.1 * (x * x + z * z));
    z *= 1.06 - 0.12 * Math.max(0, -x);
    p.setXYZ(i, x * 0.62 * mida, y * 0.62 * mida, z * 0.60 * mida);
  }
  g.computeVertexNormals(); return g;
}
function capFerro(ample: number, sola: number): T.BufferGeometry {
  // Perfil vist des de la cara: taló a z=0, punta a z=llarg
  const s = new T.Shape(); s.moveTo(-0.02, 0.05); s.lineTo(0.62, 0); s.quadraticCurveTo(0.80, 0.02, 0.82, 0.22); s.quadraticCurveTo(0.84, ample, 0.68, ample); s.quadraticCurveTo(0.56, ample, 0.10, 0.34); s.quadraticCurveTo(0.02, 0.30, -0.02, 0.38); s.lineTo(-0.02, 0.05);
  const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 16 }), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i), x = p.getZ(i); const e = Math.max(0, 1 - y / 0.4) * sola; p.setXYZ(i, x > 0.02 ? 0.03 + (x - 0.02) * 0.2 : x - e, y, z); }
  g.computeVertexNormals(); return g;
}
export type Pal3D = { grup: T.Group; llarg: number; llenca: () => void };
/** Pal genèric. El grip és a l'origen i la vara baixa per l'eix −Y. La cara mira a +X i la punta a +Z. */
export function creaPal(tipus: TipusPal, loft: number | null, colors: Partial<ColorsPal> = {}, vinil = false): Pal3D {
  const c = { ...COLORS_PAL[tipus], ...colors }, g = new T.Group(), L = LLARG[tipus] - (tipus === 'ferro' && loft ? (loft - 30) * 0.045 : tipus === 'fusta' && loft ? (loft - 15) * 0.06 : 0);
  const mats: T.Material[] = [], mat = (o: T.MeshPhysicalMaterialParameters) => { const m = new T.MeshPhysicalMaterial(o); mats.push(m); return m; };
  const metall = tipus === 'ferro' || tipus === 'wedge' || tipus === 'putter', posa = (q: T.BufferGeometry, m: T.Material, y = 0) => { const x = new T.Mesh(q, m); x.position.y = y; x.castShadow = true; g.add(x); return x; };
  posa(geo('grip', () => { const x = new T.CylinderGeometry(0.115, 0.085, 2.6, 20, 12); return x; }), mat({ color: c.grip, roughness: 0.85 }), -1.3);
  posa(geo('tap', () => new T.SphereGeometry(0.115, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1)), mats[0]!);
  posa(geo(`vara${L.toFixed(2)}`, () => new T.CylinderGeometry(0.07, 0.045, L - 2.5, 16)), mat({ color: c.vara, metalness: metall ? 0.95 : 0.2, roughness: metall ? 0.22 : 0.35, clearcoat: 0.6 }), -2.5 - (L - 2.5) / 2);
  const cap = new T.Group(); cap.position.y = -L; cap.rotation.x = ((90 - LIE[tipus]) * Math.PI) / 180;
  const lo = ((loft ?? { driver: 10, fusta: 16, hibrid: 22, ferro: 32, wedge: 54, putter: 3 }[tipus]) * Math.PI) / 180;
  const capM = mat(metall ? { color: c.cap, metalness: 0.92, roughness: vinil ? 0.3 : 0.26 } : { color: c.cap, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
  const afegeix = (q: T.BufferGeometry, m: T.Material) => { const x = new T.Mesh(q, m); x.castShadow = true; cap.add(x); return x; };
  if (tipus === 'driver' || tipus === 'fusta' || tipus === 'hibrid') {
    const mida = { driver: 1, fusta: 0.78, hibrid: 0.62 }[tipus];
    const m = afegeix(geo(`fusta${mida}`, () => capFusta(mida)), capM); m.position.set(-0.08 * mida, 0.2 * mida, 0.42 * mida); if (tipus === 'hibrid') m.scale.x = 0.7;
    const cara = afegeix(geo(`cara${mida}`, () => new T.CircleGeometry(0.40 * mida, 40).scale(1.2, 0.62, 1)), mat({ color: '#a7adb2', metalness: 0.8, roughness: 0.4 })); cara.rotation.y = Math.PI / 2; cara.position.set(m.position.x + (tipus === 'hibrid' ? 0.7 : 1) * 0.402 * mida, 0.22 * mida, 0.42 * mida);
    const coll = afegeix(geo('coll', () => new T.CylinderGeometry(0.075, 0.11, 0.5, 16)), capM); coll.position.set(0, 0.34 * mida + 0.05, 0.0);
  } else if (tipus === 'putter') {
    const m = afegeix(geo('putter', () => { const s = new T.Shape(); s.absarc(0, 0, 0.5, Math.PI / 2, (3 * Math.PI) / 2, false); s.lineTo(0.12, -0.5); s.lineTo(0.12, 0.5); s.lineTo(0, 0.5); const x = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 24 }); return x.rotateX(-Math.PI / 2); }), capM); m.position.set(0, 0.02, 0.34);
    const l = afegeix(geo('linia', () => new T.BoxGeometry(0.4, 0.02, 0.03)), mat({ color: '#f5f5f0', roughness: 0.5 })); l.position.set(-0.2, 0.262, 0.34);
    const n = afegeix(geo('coll2', () => new T.CylinderGeometry(0.05, 0.05, 0.4, 12)), capM); n.position.set(0, 0.3, 0.05);
  } else {
    const w = tipus === 'wedge', p = new T.Group(); p.rotation.z = lo * 0.92; cap.add(p);
    const m = new T.Mesh(geo(w ? 'wedge' : 'ferro', () => capFerro(w ? 0.62 : 0.54, w ? 0.13 : 0.09)), capM); m.castShadow = true; p.add(m);
    const r = mat({ color: '#6d7478', metalness: 0.7, roughness: 0.55 });
    for (let i = 0; i < 9; i++) { const b = new T.Mesh(geo('ranura', () => new T.BoxGeometry(0.006, 0.008, 0.42)), r); b.position.set(0.047, 0.08 + i * 0.036, 0.38); p.add(b); }
    const n = afegeix(geo('coll3', () => new T.CylinderGeometry(0.07, 0.09, 0.62, 16)), capM); n.position.set(0, 0.40, 0.0); n.rotation.x = -((90 - LIE[tipus]) * Math.PI) / 180;
  }
  g.add(cap);
  return { grup: g, llarg: L, llenca: () => mats.forEach((m) => m.dispose()) };
}
