import * as T from 'three';
import type { Cos } from './cos';
import type { Postura } from './postura';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), G = Math.PI / 180;
/** Claus del swing d'un dretà amb l'objectiu a +X. Mans en el marc del pit, en fraccions de la llargada del braç. */
type Clau = { t: number; maluc: number; pit: number; inc: number; cost: number; dx: number; dz: number; dy: number; mx: number; my: number; mz: number; vx: number; vy: number; vz: number; cap: number; talo: number; gir: number };
const K = (t: number, maluc: number, pit: number, inc: number, cost: number, dx: number, dz: number, dy: number, m: number[], v: number[], cap: number, talo: number, gir: number): Clau => ({ t, maluc, pit, inc, cost, dx, dz, dy, mx: m[0]!, my: m[1]!, mz: m[2]!, vx: v[0]!, vy: v[1]!, vz: v[2]!, cap, talo, gir });
/** t: 0 inici, 1 dalt, 2 impacte, 3 final */
const CLAUS: Clau[] = [
  K(0, 0, 0, 36, -4, 0, -1.0, -0.55, [0.03, -0.72, 0.60], [0.02, -0.80, 0.60], 0, 0, 0.08),
  K(0.3, -8, -28, 36, -4, -0.05, -1.0, -0.55, [0.02, -0.70, 0.62], [-0.72, -0.62, 0.28], -4, 0, 0.08),
  K(0.6, -24, -58, 35, -3, -0.15, -0.95, -0.55, [0.0, -0.30, 0.90], [-0.30, 0.92, 0.10], -10, 0, 0.08),
  K(1, -42, -92, 33, -2, -0.22, -0.9, -0.55, [-0.10, 0.34, 0.80], [0.90, 0.22, -0.36], -18, 0, 0.08),
  K(1.5, -8, -52, 34, 2, 0.20, -0.95, -0.7, [-0.16, -0.36, 0.86], [-0.35, 0.80, -0.48], -8, 0.05, 0.06),
  K(1.82, 26, -8, 35, 6, 0.50, -1.0, -0.5, [-0.08, -0.72, 0.62], [-0.62, -0.62, 0.48], 0, 0.18, 0.0),
  K(2, 40, 14, 35, 8, 0.62, -1.0, -0.35, [-0.06, -0.72, 0.62], [-0.05, -0.80, 0.60], 2, 0.26, -0.05),
  K(2.25, 58, 46, 31, 9, 0.80, -0.9, -0.2, [0.06, -0.55, 0.78], [0.86, -0.42, 0.28], 14, 0.45, -0.3),
  K(2.55, 78, 84, 20, 6, 0.95, -0.6, -0.1, [0.10, 0.10, 0.92], [0.42, 0.85, -0.30], 44, 0.75, -0.75),
  K(3, 92, 112, 6, 2, 1.05, -0.35, 0, [0.30, 0.42, 0.62], [-0.72, -0.10, -0.68], 78, 1.0, -1.1),
];
const catmull = (a: number, b: number, c: number, d: number, u: number, da: number, db: number, dc: number) => {
  // Hermite amb pendents segons el temps real entre claus
  const m1 = ((b - a) / (da || 1) + (c - b) / db) / 2 * db, m2 = ((c - b) / db + (d - c) / (dc || 1)) / 2 * db, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c + (u3 - u2) * m2;
};
export function clau(t: number): Clau {
  const n = CLAUS.length; let i = 0; while (i < n - 2 && t > CLAUS[i + 1]!.t) i++;
  const b = CLAUS[i]!, c = CLAUS[i + 1]!, a = CLAUS[Math.max(0, i - 1)]!, d = CLAUS[Math.min(n - 1, i + 2)]!, u = Math.max(0, Math.min(1, (t - b.t) / (c.t - b.t))), o = {} as Clau;
  for (const k of Object.keys(b) as (keyof Clau)[]) o[k] = catmull(a[k], b[k], c[k], d[k], u, b.t - a.t, c.t - b.t, d.t - c.t);
  return o;
}
export const DURADA = { pujada: 0.84, baixada: 0.27, final: 0.55 };
/** Segons des de l'inici del swing → moment del swing (0 a 3) */
export const moment = (s: number, d = DURADA) => (s <= 0 ? 0 : s < d.pujada ? (1 - Math.cos((s / d.pujada) * Math.PI)) / 2 : s < d.pujada + d.baixada ? 1 + ((s - d.pujada) / d.baixada) ** 1.55 : Math.min(3, 2 + (1 - (1 - Math.min(1, (s - d.pujada - d.baixada) / d.final)) ** 1.9)));

export type PosturaPal = { postura: Postura; /** Extrem del grip i direcció de la vara */ grip: T.Vector3; vara: T.Vector3 };
export function posturaSwing(cos: Cos, t: number, estret = 1): PosturaPal {
  const k = clau(t), R = cos.repos, esc = R['bra.L']!.y / 14.03, arm = (R['bra.L']!.distanceTo(R['avant.L']!) + R['avant.L']!.distanceTo(R['ma.L']!)) * 1.0;
  const pit = new T.Euler(k.inc * G, k.pit * G, k.cost * G), mal = new T.Euler(k.inc * 0.45 * G, k.maluc * G, 0), maluc = V(k.dx, k.dy, k.dz).multiplyScalar(esc);
  // Centre de les espatlles, seguint la columna
  const col = R['bra.L']!.clone().add(R['bra.R']!).multiplyScalar(0.5).sub(R['arrel']!), q1 = new T.Quaternion().setFromEuler(mal), q3 = new T.Quaternion().setFromEuler(pit);
  const c = R['arrel']!.clone().add(maluc).add(col.clone().applyQuaternion(q1.clone().slerp(q3, 0.55)));
  const vara = V(k.vx, k.vy, k.vz).normalize(), grip = c.clone().add(V(k.mx, k.my, k.mz).multiplyScalar(arm * 1.08).applyQuaternion(q3));
  const ei = c.clone().add(V(1.5, 0, 0).multiplyScalar(esc).applyQuaternion(q3)), ed = c.clone().add(V(-1.5, 0, 0).multiplyScalar(esc).applyQuaternion(q3));
  const p1 = grip.clone(), p2 = grip.clone().addScaledVector(vara, 0.95), sep = R['peu.L']!.x * 0.86 * estret;
  const baix = V(0, -1, -0.15).applyQuaternion(q3);
  return { grip: grip.clone().addScaledVector(vara, -0.55), vara, postura: {
    maluc, malucGir: mal, tronc: pit, mira: new T.Euler((k.inc * 0.92 + (k.cap > 30 ? -8 : 4)) * G, k.cap * G, k.cost * 0.4 * G),
    peus: [{ x: sep, z: 0, gir: 0.3, talo: 0 }, { x: -sep, z: 0, gir: k.gir, talo: k.talo }],
    mans: [{ punt: p1, eix: vara, dits: p1.clone().sub(ei).normalize(), colze: baix.clone().add(V(0.35, 0, 0).applyQuaternion(q3)) }, { punt: p2, eix: vara, dits: p2.clone().sub(ed).normalize(), colze: baix.clone().add(V(-0.45, 0, -0.2).applyQuaternion(q3)) }],
  } };
}
