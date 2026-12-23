import type { TipusPal } from '../tipus';

/**
 * El vol de la bola: una sola física per a tot el que es dibuixa, al mapa i en 3D. Equacions de moviment amb gravetat, resistència i
 * sustentació per l'efecte, a passos fixos, i després bots i rodolament sobre el terreny.
 *
 * Coeficients. La forma és la que es fa servir des de Smits i Smith (1994): Cd puja amb l'efecte i Cl va amb S elevat a un exponent, on
 * S = ω·r / v. Els valors s'han ajustat a les mitjanes que publica TrackMan (PGA i LPGA Tour, 23 pals): el vol surt amb un 1,9 % d'error
 * mitjà i un 4,5 % com a màxim. La prova `vol.test.ts` ho comprova. El bot és el model de Penner (2002), i és la part menys exacta.
 */
const G = 9.81, R = 0.02134, M = 0.04593, A = Math.PI * R * R, NU = 1.56e-5, C = { d0: 0.2097, ds: 0.1538, dre: 0.2115, l: 0.463, e: 0.4059, frena: 0.05 };
export const RHO = 1.184, PAS = 1 / 120;
export type Sortida = { /** m/s */ v: number; /** Alçada de sortida, en graus */ angle: number; /** Direcció en el pla: x cap a l'est i z cap al sud */ dx: number; dz: number; /** rpm */ efecte: number; /** Inclinació de l'eix de l'efecte, en graus: positiu, cap a la dreta */ eix?: number };
export type Medi = { /** Alçada del terreny en un punt */ terra?: (x: number, z: number) => number; /** Vent en m/s: cap on bufa */ vent?: { x: number; z: number }; rho?: number; /** Frenada en rodar (fracció de la gravetat) */ roda?: number };
export type Vol = { /** x, y, z i segons, tot seguit, cada pas */ p: Float32Array; n: number; /** Mostra del primer bot, o 0 si no vola */ cau: number; alt: number; metres: number; vol: number; angleCaiguda: number; durada: number };

const PLA = () => 0;
/** Restitució del bot segons la velocitat vertical (Penner, 2002) */
const restitucio = (v: number) => (v < 20 ? 0.51 - 0.0375 * v + 0.000903 * v * v : 0.12);

export function simula(s: Sortida, m: Medi = {}, x0 = 0, z0 = 0): Vol {
  const terra = m.terra ?? PLA, wx = m.vent?.x ?? 0, wz = m.vent?.z ?? 0, k = (0.5 * (m.rho ?? RHO) * A) / M, d = Math.hypot(s.dx, s.dz) || 1, ux = s.dx / d, uz = s.dz / d, a = (s.angle * Math.PI) / 180, ex = ((s.eix ?? 0) * Math.PI) / 180, P: number[] = [];
  let x = x0, z = z0, y = terra(x, z), vx = Math.cos(a) * s.v * ux, vz = Math.cos(a) * s.v * uz, vy = Math.sin(a) * s.v, w = (s.efecte * Math.PI) / 30, t = 0, alt = 0, cau = 0, angleCaiguda = 0; const y0 = y;
  // Eix de l'efecte: horitzontal i perpendicular a la sortida; inclinat, la bola gira cap a un costat
  const nx = -uz * Math.cos(ex), ny = -Math.sin(ex), nz = ux * Math.cos(ex); let bx = nx, by = ny, bz = nz;
  const forca = (px: number, py: number, pz: number, o: [number, number, number]) => { const rx = px - wx, rz = pz - wz, v = Math.hypot(rx, py, rz) || 1e-6, S = (Math.abs(w) * R) / v, Re = (v * 2 * R) / NU, cd = C.d0 + C.ds * Math.min(S, 1.2) + C.dre * Math.min(1, Math.max(0, (1.4e5 - Re) / 1e5)), cl = C.l * Math.min(S, 1.2) ** C.e, q = k * v; o[0] = -q * cd * rx + q * cl * (by * rz - bz * py); o[1] = -G - q * cd * py + q * cl * (bz * rx - bx * rz); o[2] = -q * cd * rz + q * cl * (bx * py - by * rx); };
  const f1: [number, number, number] = [0, 0, 0], f2: [number, number, number] = [0, 0, 0], posa = () => { P.push(x, y, z, t); if (y - y0 > alt) alt = y - y0; }; posa();
  let volant = s.angle > 0.5 && s.v > 0.5;
  for (let i = 0; i < 6000; i++) {
    if (volant) {
      forca(vx, vy, vz, f1); forca(vx + (f1[0] * PAS) / 2, vy + (f1[1] * PAS) / 2, vz + (f1[2] * PAS) / 2, f2);
      const ax = vx + f2[0] * PAS, ay = vy + f2[1] * PAS, az = vz + f2[2] * PAS, qx = x + ((vx + ax) * PAS) / 2, qy = y + ((vy + ay) * PAS) / 2, qz = z + ((vz + az) * PAS) / 2, h = qy - terra(qx, qz);
      if (h <= 0 && i > 1) {
        // Contacte dins del pas: es troba el punt exacte, perquè la bola no travessi mai el terreny
        const h0 = Math.max(0, y - terra(x, z)), u = h0 / (h0 - h || 1e-9); x += (qx - x) * u; z += (qz - z) * u; y = terra(x, z); t += PAS * u; vx += (ax - vx) * u; vy += (ay - vy) * u; vz += (az - vz) * u;
        const e = 0.4, gx = (terra(x + e, z) - terra(x - e, z)) / (2 * e), gz = (terra(x, z + e) - terra(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz), Nx = -gx / l, Ny = 1 / l, Nz = -gz / l;
        if (!cau) { cau = P.length / 4; angleCaiguda = (Math.atan2(-vy, Math.hypot(vx, vz)) * 180) / Math.PI; }
        const vn = vx * Nx + vy * Ny + vz * Nz, r = restitucio(Math.abs(vn)); let tx = vx - vn * Nx, ty = vy - vn * Ny, tz = vz - vn * Nz; const vt = Math.hypot(tx, ty, tz) || 1e-6, nou = Math.max(-1.5, (5 / 7) * vt - (2 / 7) * R * w); tx *= nou / vt; ty *= nou / vt; tz *= nou / vt; w = -nou / R; bx = nx; by = 0; bz = nz;
        const surt = -vn * r; vx = tx + surt * Nx; vy = ty + surt * Ny; vz = tz + surt * Nz; if (surt < 0.6) { volant = false; vy = 0; } posa(); continue;
      }
      x = qx; y = qy; z = qz; vx = ax; vy = ay; vz = az; w *= 1 - C.frena * PAS;
    } else {
      const v = Math.hypot(vx, vz), e = 0.4, gx = (terra(x + e, z) - terra(x - e, z)) / (2 * e), gz = (terra(x, z + e) - terra(x, z - e)) / (2 * e), fre = (m.roda ?? 0.2) * G * (5 / 7) * PAS; if (v <= fre) break;
      const q = (v - fre) / v, pend = 5 / 7; vx = vx * q - pend * G * gx * PAS; vz = vz * q - pend * G * gz * PAS; x += vx * PAS; z += vz * PAS; y = terra(x, z);
    }
    t += PAS; posa(); if (t > 24) break;
  }
  const p = new Float32Array(P), n = P.length / 4, dist = (i: number) => Math.hypot(p[i * 4]! - x0, p[i * 4 + 2]! - z0);
  return { p, n, cau, alt, metres: dist(n - 1), vol: cau ? dist(cau) : 0, angleCaiguda, durada: p[(n - 1) * 4 + 3]! };
}

/** Sortides habituals per pal (mitjanes de l'LPGA Tour publicades per TrackMan, més a prop d'un aficionat que les masculines): vol en metres, m/s, graus i rpm */
const HABITUAL: { pal: TipusPal; vol: number; v: number; angle: number; efecte: number }[] = [
  { pal: 'driver', vol: 199, v: 62.6, angle: 13.2, efecte: 2611 }, { pal: 'fusta', vol: 178, v: 59, angle: 11.2, efecte: 2704 }, { pal: 'hibrid', vol: 159, v: 55, angle: 12.7, efecte: 4693 }, { pal: 'ferro', vol: 155, v: 51.9, angle: 14.3, efecte: 4801 }, { pal: 'ferro', vol: 139, v: 48.7, angle: 17.1, efecte: 5943 },
  { pal: 'ferro', vol: 129, v: 46.5, angle: 19, efecte: 6699 }, { pal: 'ferro', vol: 119, v: 44.7, angle: 20.8, efecte: 7494 }, { pal: 'ferro', vol: 109, v: 41.6, angle: 23.9, efecte: 7589 }, { pal: 'wedge', vol: 98, v: 38.4, angle: 25.7, efecte: 8403 },
];
/** Com deu haver sortit un cop de `metres` amb aquell pal. Sense pal, el que fa habitualment aquella distància. */
function tipus(metres: number, pal?: TipusPal | null) { const l = pal && pal !== 'putter' ? HABITUAL.filter((h) => h.pal === pal) : HABITUAL; return l.reduce((a, b) => (Math.abs(b.vol * 1.06 - metres) < Math.abs(a.vol * 1.06 - metres) ? b : a)); }

/** Velocitat de sortida que porta la bola a `metres` en línia recta sobre aquest terreny, amb els angles habituals del pal */
export function sortidaPer(metres: number, dx: number, dz: number, pal?: TipusPal | null, m: Medi = {}, x0 = 0, z0 = 0): Sortida {
  const h = tipus(metres, pal), putt = pal === 'putter', curt = metres < 30 && !putt; let a = 0.3, b = 95;
  const de = (v: number): Sortida => ({ v, angle: putt ? 0 : curt ? 24 : h.angle, dx, dz, efecte: putt ? 0 : h.efecte * Math.min(1.15, v / h.v) }), l = Math.hypot(dx, dz) || 1, fins = (q: Vol) => { const i = (q.n - 1) * 4; return ((q.p[i]! - x0) * dx + (q.p[i + 2]! - z0) * dz) / l; };
  for (let i = 0; i < 22; i++) { const v = (a + b) / 2; if (fins(simula(de(v), m, x0, z0)) < metres) a = v; else b = v; }
  return de((a + b) / 2);
}
/**
 * Reconstrueix el vol d'un cop marcat: només se'n saben l'inici i el final, i el camí del mig és el d'una bola que hi arriba.
 * La petita diferència que queda al final es reparteix perquè acabi exactament on es va marcar.
 */
export function reconstrueix(a: { x: number; z: number }, b: { x: number; z: number }, pal: TipusPal | null | undefined, m: Medi = {}): Vol {
  const dx = b.x - a.x, dz = b.z - a.z, D = Math.hypot(dx, dz), v = simula(sortidaPer(D, dx, dz, pal, m, a.x, a.z), m, a.x, a.z), i = (v.n - 1) * 4, ex = b.x - v.p[i]!, ez = b.z - v.p[i + 2]!, T = v.durada || 1, terra = m.terra ?? PLA;
  for (let k = 0; k < v.n; k++) { const u = v.p[k * 4 + 3]! / T, x = v.p[k * 4]!, z = v.p[k * 4 + 2]!, sobre = v.p[k * 4 + 1]! - terra(x, z); v.p[k * 4] = x + ex * u; v.p[k * 4 + 2] = z + ez * u; v.p[k * 4 + 1] = terra(x + ex * u, z + ez * u) + Math.max(0, sobre); }
  return { ...v, metres: D };
}
/** On és la bola al segon `t`, interpolant entre passos */
export function bolaA(v: Vol, t: number, o = { x: 0, y: 0, z: 0 }) { let a = 0, b = v.n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (v.p[c * 4 + 3]! <= t) a = c; else b = c; } const t0 = v.p[a * 4 + 3]!, t1 = v.p[b * 4 + 3]!, u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1, q = (e: number) => v.p[a * 4 + e]! + (v.p[b * 4 + e]! - v.p[a * 4 + e]!) * u; o.x = q(0); o.y = q(1); o.z = q(2); return o; }
/** Fracció del camí, a vista d'ocell, que la bola ha fet al segon `t`. El mapa i el 3D avancen igual. */
export function avancVol(v: Vol, t: number): number { const q = bolaA(v, t), dx = v.p[(v.n - 1) * 4]! - v.p[0]!, dz = v.p[(v.n - 1) * 4 + 2]! - v.p[2]!, l = dx * dx + dz * dz; return l ? Math.min(1, Math.max(0, ((q.x - v.p[0]!) * dx + (q.z - v.p[2]!) * dz) / l)) : 1; }
/** Punts per dibuixar: els mínims perquè la corba sigui llisa, triats per angle i mai saltant-se un bot */
export function simplifica(v: Vol, maxim = 140): number[] { const o = [0], pas = Math.max(1, Math.floor(v.n / maxim)); for (let i = 1; i < v.n - 1; i++) { const y0 = v.p[(i - 1) * 4 + 1]!, y1 = v.p[i * 4 + 1]!, y2 = v.p[(i + 1) * 4 + 1]!; if (i - o.at(-1)! >= pas || (y1 <= y0 && y2 > y1 + 1e-4)) o.push(i); } o.push(v.n - 1); return o; }
