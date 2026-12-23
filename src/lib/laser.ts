import type { Punt } from '../tipus';
import { pla } from './geo';
import type { Contorn } from './relleu';

/**
 * Làser de l'app. Cap web no pot fer servir el làser ni el LiDAR del telèfon: la distància surt de dues mesures de debò.
 * 1. Punteria: posició del GPS i direcció de la càmera contra els contorns reals del forat.
 * 2. Òptica: l'alçada coneguda de la bandera i els píxels que ocupa a la imatge, com els telèmetres d'abans.
 */
const G = Math.PI / 180, gira = (x: number) => ((x % 360) + 360) % 360;
/** Diferència entre dos rumbs, de -180 a 180 */
export const diferencia = (a: number, b: number) => gira(a - b + 180) - 180;

export type Orientacio = { /** rumb de la càmera del darrere en el marc del sensor */ rumb: number; /** graus per sobre de l'horitzó */ alt: number; /** rumb de la part de dalt del telèfon, i quant de fiable és */ dalt: number; pla: number };
/** Cap on mira la càmera del darrere, segons els angles de DeviceOrientation (ordre Z-X'-Y'') */
export function orientacio(alpha: number, beta: number, gamma: number): Orientacio {
  const a = alpha * G, b = beta * G, c = gamma * G;
  // La càmera mira cap a l'eix -z del telèfon
  const e = -(Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c)), n = -(Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c)), u = -Math.cos(b) * Math.cos(c);
  const de = -Math.sin(a) * Math.cos(b), dn = Math.cos(a) * Math.cos(b);
  return { rumb: gira(Math.atan2(e, n) / G), alt: Math.asin(Math.max(-1, Math.min(1, u))) / G, dalt: gira(Math.atan2(de, dn) / G), pla: Math.hypot(de, dn) };
}
/** Mitjana suau d'un angle, sense salts al pas pel nord */
export const suavitza = (abans: number | null, nou: number, pes: number) => (abans === null ? gira(nou) : gira(abans + diferencia(nou, abans) * pes));

/** Llargada focal, en fraccions del costat llarg de la imatge. Sense calibrar: un gran angular de 26 mm, el més habitual, amb un marge ample. */
export const FOCAL_SORTIDA = { f: 0.75, error: 0.1 }, ERROR_CALIBRAT = 0.015;
export type Focal = { f: number; error: number };
/** Calibratge: el mateix objecte a `p` per sobre del centre i després a `p` per sota (fracció del costat llarg). Els graus que s'ha inclinat el telèfon donen la focal. */
export function focalCalibrada(p: number, alt1: number, alt2: number): number | null {
  const d = Math.abs(alt2 - alt1); if (d < 8) return null;
  const f = p / Math.tan((d / 2) * G); return f > 0.45 && f < 1.6 ? f : null;
}
/** Bandera reglamentària: com a mínim 2,13 m (7 peus) és el que en recomana la USGA */
export const ALT_BANDERA = 2.13;
export type Optica = { metres: number; error: number };
/** `dalt` i `baix`: alçada de les dues marques respecte del centre de la imatge, en píxels de la imatge i positiu cap amunt; `costat`: píxels del costat llarg */
export function distanciaOptica(alcada: number, dalt: number, baix: number, costat: number, focal: Focal): Optica | null {
  const F = focal.f * costat, px = dalt - baix; if (px < 6) return null;
  // Tan de la diferència d'angles: val encara que la bandera no sigui al mig
  const metres = alcada / Math.tan(Math.atan(dalt / F) - Math.atan(baix / F)); if (!(metres > 1 && metres < 900)) return null;
  return { metres, error: metres * Math.hypot(1.5 / px, focal.error, 0.03) };
}
/** Píxels que hauria de fer una bandera a una distància: per posar les marques a prop d'on aniran */
export const pixelsBandera = (metres: number, alcada: number, costat: number, f: number) => (alcada / metres) * f * costat;

export type Tros = { t: Contorn['t']; des: number; fins: number; centre: number };
/** Trossos de cada contorn que travessa la direcció on s'apunta, del més a prop al més lluny. S'obre un ventall petit perquè la brúixola no és exacta. */
export function apuntat(jo: Punt, rumbCamera: number, contorns: Contorn[], ventall = 2, maxim = 420): Tros[] {
  const o: Tros[] = [];
  for (const c of contorns) {
    const p = c.p.map((q) => pla(jo, q)); if (p.length < 3) continue;
    if (Math.min(...p.map((q) => Math.hypot(q.e, q.n))) > maxim) continue;
    let min = Infinity, max = -Infinity, dins = false;
    for (const k of ventall ? [-1, 0, 1] : [0]) {
      const r = (rumbCamera + k * ventall) * G, de = Math.sin(r), dn = Math.cos(r), l: number[] = [];
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const a = p[j]!, b = p[i]!, sa = a.e * dn - a.n * de, sb = b.e * dn - b.n * de; if (sa > 0 === sb > 0) continue;
        const u = sa / (sa - sb), t = (a.e + (b.e - a.e) * u) * de + (a.n + (b.n - a.n) * u) * dn; if (t > 0) l.push(t);
      }
      if (l.length % 2) { dins = true; l.push(0); }
      if (l.length) { min = Math.min(min, ...l); max = Math.max(max, ...l); }
    }
    if (max > 0 && min < maxim && !(dins && c.t !== 'g')) o.push({ t: c.t, des: dins ? 0 : min, fins: max, centre: (min + max) / 2 });
  }
  return o.sort((a, b) => a.des - b.des);
}
