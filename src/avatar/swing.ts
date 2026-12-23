import * as T from 'three';
import type { TipusPal } from '../tipus';
import type { Cos } from './cos';
import { LIE, LLARG } from './pals3d';
import type { Postura } from './postura';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), G = Math.PI / 180, lim = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suau = (v: number) => { const u = lim(v); return u * u * (3 - 2 * u); };

/**
 * Swing d'un dretà amb l'objectiu a +X, com una cadena: malucs, pit, braços, mans i pal. `t` és el moment del swing: 0 col·locat, 1 dalt,
 * 2 impacte i 3 final. El cap del pal passa exactament per la bola.
 */
type Tempo = { pujada: number; baixada: number; final: number };
/** El driver: peus, bola cap al taló de davant, tee, inclinació del tronc en graus i tempo en segons. És el swing del vídeo de la ronda. */
const BOLA = 0.84, TEE = 0.45, INC = 32, PES = -0.12, PAL: TipusPal = 'driver';
export const TEMPO: Tempo = { pujada: 0.84, baixada: 0.27, final: 0.66 };

export type Fase = 'rutina' | 'colocat' | 'sortida' | 'pujada' | 'dalt' | 'transicio' | 'baixada' | 'impacte' | 'acompanya' | 'final';
/** Rutina abans del cop: mira l'objectiu, torna a la bola i belluga el pal */
export const RUTINA = 2.2;
const TALLS: [number, Fase][] = [[0.3, 'sortida'], [0.9, 'pujada'], [1.03, 'dalt'], [1.3, 'transicio'], [1.97, 'baixada'], [2.04, 'impacte'], [2.55, 'acompanya'], [9, 'final']];
/** Fase del swing `s` segons després de començar a moure el pal. Abans de zero, la rutina. */
export const fase = (s: number): Fase => { if (s < -0.35) return 'rutina'; if (s <= 0) return 'colocat'; const t = moment(s); return TALLS.find(([x]) => t < x)![1]; };
/** Segons des de l'inici del swing → moment del swing (0 a 3). La velocitat no fa cap salt a l'impacte. */
export const moment = (s: number, d = TEMPO, frena = (d.final * 1.42) / d.baixada) => (s <= 0 ? 0 : s < d.pujada ? (1 - Math.cos((s / d.pujada) * Math.PI)) / 2 : s < d.pujada + d.baixada ? 1 + ((s - d.pujada) / d.baixada) ** 1.55 : 3 - (1 - Math.min(1, (s - d.pujada - d.baixada) / d.final)) ** frena);

/** Una clau: girs en graus, mans en el marc del pit (en llargades de braç), vara i obertura de la cara respecte al pla (90 vol dir punta amunt) */
type Clau = { t: number; maluc: number; pit: number; inc: number; cost: number; dx: number; dz: number; dy: number; mx: number; my: number; mz: number; /** Angle de la vara dins del pla: 0 cap a la bola, positiu en pujar */ vb: number; /** Quant surt del pla */ ve: number; cap: number; talo: number; gir: number; cara: number };
const K = (t: number, maluc: number, pit: number, inc: number, cost: number, dx: number, dz: number, dy: number, m: number[], v: number[], cap: number, talo: number, gir: number, cara: number): Clau => ({ t, maluc, pit, inc, cost, dx, dz, dy, mx: m[0]!, my: m[1]!, mz: m[2]!, vb: v[0]!, ve: v[1]!, cap, talo, gir, cara });
export const CLAUS: Clau[] = [
  K(0, 0, 0, 36, 11, 0, -1.0, -0.55, [0.03, -0.72, 0.60], [0, 0], 0, 0, 0.08, 0),
  K(0.3, -8, -28, 36, 7, -0.05, -1.0, -0.55, [0.02, -0.70, 0.62], [47, -9], -4, 0, 0.08, 52),
  K(0.6, -24, -58, 35, -2, -0.15, -0.95, -0.55, [0.0, -0.30, 0.90], [155, 53], -10, 0, 0.08, 86),
  K(1, -42, -92, 33, -2, -0.22, -0.9, -0.55, [-0.10, 0.32, 0.81], [210, -21], -18, 0, 0.08, 90),
  K(1.5, -8, -44, 34, 2, 0.20, -0.95, -0.7, [-0.16, -0.36, 0.86], [159, 5], -8, 0.05, 0.06, 88),
  K(1.7, 16, -16, 34.5, 4, 0.38, -0.98, -0.6, [-0.17, -0.60, 0.74], [111, 0], -3, 0.1, 0.03, 74),
  K(1.86, 29, 6, 35, 6.5, 0.53, -1.0, -0.47, [-0.12, -0.71, 0.64], [56, 0], 0, 0.19, 0.0, 40),
  K(2, 40, 22, 35, 8, 0.62, -1.0, -0.35, [-0.06, -0.72, 0.62], [0, 0], 2, 0.26, -0.05, 0),
  K(2.25, 58, 45, 31, 9, 0.80, -0.9, -0.2, [0.02, -0.61, 0.72], [-94, 0], 14, 0.45, -0.3, -56),
  K(2.55, 78, 84, 20, 6, 0.95, -0.6, -0.1, [0.10, -0.05, 0.90], [-162, 14], 44, 0.75, -0.75, -86),
  K(3, 92, 112, 6, 2, 1.05, -0.35, 0, [0.33, 0.23, 0.69], [-250, -37], 78, 1.0, -1.1, -90),
];
const NOMS = Object.keys(CLAUS[0]!) as (keyof Clau)[];
/** Hermite amb pendents segons el temps real entre claus: posició i velocitat seguides */
function interpola(L: Clau[], n: keyof Clau, t: number): number {
  let i = 0; while (i < L.length - 2 && t > L[i + 1]!.t) i++;
  const b = L[i]!, c = L[i + 1]!, a = L[Math.max(0, i - 1)]!, d = L[Math.min(L.length - 1, i + 2)]!, db = c.t - b.t, u = lim((t - b.t) / db), u2 = u * u, u3 = u2 * u;
  const m1 = (((b[n] - a[n]) / (b.t - a.t || 1) + (c[n] - b[n]) / db) / 2) * db, m2 = (((c[n] - b[n]) / db + (d[n] - c[n]) / (d.t - c.t || 1)) / 2) * db;
  return (2 * u3 - 3 * u2 + 1) * b[n] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[n] + (u3 - u2) * m2;
}
/** La baixada comença per baix: els malucs tornen quan els braços encara pugen, i el pit els segueix */
const AVANC: Partial<Record<keyof Clau, number>> = { maluc: 0.16, dx: 0.16, pit: 0.07, cost: 0.07 };
const mostra = (L: Clau[], t: number): Clau => { const w = suau((t - 0.7) / 0.3) * suau((2 - t) / 0.5), o = {} as Clau; for (const n of NOMS) o[n] = interpola(L, n, t + (AVANC[n] ?? 0) * w); return o; };

export type PosturaPal = { postura: Postura; /** Extrem del grip i direcció de la vara */ grip: T.Vector3; vara: T.Vector3; /** Cap on mira la cara del pal */ cara: T.Vector3 };
/** Mesures del cos amb la clau aplicada: centre de les espatlles i gir del pit */
function tronc(cos: Cos, k: Clau) {
  const R = cos.repos, esc = R['bra.L']!.y / 14.03, arm = R['bra.L']!.distanceTo(R['avant.L']!) + R['avant.L']!.distanceTo(R['ma.L']!), pit = new T.Euler(k.inc * G, k.pit * G, k.cost * G), mal = new T.Euler(k.inc * 0.45 * G, k.maluc * G, 0), maluc = V(k.dx, k.dy, k.dz).multiplyScalar(esc);
  const col = R['bra.L']!.clone().add(R['bra.R']!).multiplyScalar(0.5).sub(R['arrel']!), q1 = new T.Quaternion().setFromEuler(mal), q3 = new T.Quaternion().setFromEuler(pit);
  return { R, esc, arm: arm * 1.08, pit, mal, maluc, q3, c: R['arrel']!.clone().add(maluc).add(col.applyQuaternion(q1.slerp(q3, 0.55))) };
}

export type Swing = { /** Multiplica la mida del pal perquè el cap toqui a terra */ escala: number; /** Centre de la bola */ bola: T.Vector3; /** Punt del cap del pal que pica la bola, en el marc del pal i ja a mida */ cap: T.Vector3; posa: (s: number) => PosturaPal; dura: number; impacte: number };
/** Punt de contacte de la cara, en el marc del cap del pal (peu de la vara a l'origen, sola a terra, cara a +X i punta a +Z) */
const CONTACTE: [number, number, number] = [0.38, 0.22, 0.42];
export const R_BOLA = 0.36;
const TERRA = 0.03, /** Del cap del grip a la mà de davant, i d'una mà a l'altra */ SOBRE = 1.2, ENTRE = 1.8, SEP = 1.3;
/** Marc del pal: la cara gira `cara` graus respecte a la tangent del pla del swing */
export function marcPal(vara: T.Vector3, pla: T.Vector3, cara: number): T.Matrix4 { const n = pla.clone().addScaledVector(vara, -pla.dot(vara)).normalize(), tg = vara.clone().cross(n), a = cara * G, x = tg.multiplyScalar(-Math.cos(a)).addScaledVector(n, Math.sin(a)).normalize(), y = vara.clone().negate(); return new T.Matrix4().makeBasis(x, y, x.clone().cross(y)); }

/** El mateix marc, quan ja se sap cap on mira la cara */
export const marcaPal = (vara: T.Vector3, cara: T.Vector3) => { const y = vara.clone().negate(); return new T.Matrix4().makeBasis(cara, y, cara.clone().cross(y)); };

/** Prepara el swing per a un cos: busca la postura que porta el pal a terra i les claus que fan passar la cara per la bola. */
export function creaSwing(cos: Cos, llarg = LLARG[PAL], base = 1): Swing {
  const L = CLAUS.map((k) => ({ ...k })), k0 = L[0]!, lie = LIE[PAL] * G * 0.985, sep = cos.repos['peu.L']!.x * SEP;
  for (const k of L) k.dx += PES * (k.t < 1.6 ? 1 : 0.4);
  // Mans a l'inici: pengen sota les espatlles, i s'allarguen cap endavant el que calgui perquè el pal, amb el seu angle, toqui a terra
  const E1 = V(0, -Math.sin(lie), Math.cos(lie)), PLA = V(0, Math.cos(lie), Math.sin(lie)), varaDe = (k: Clau) => E1.clone().multiplyScalar(Math.cos(k.vb * G)).add(V(-Math.sin(k.vb * G), 0, 0)).multiplyScalar(Math.cos(k.ve * G)).addScaledVector(PLA, Math.sin(k.ve * G));
  const v0 = varaDe(k0), M0 = marcPal(v0, PLA, 0), dInc = INC - k0.inc, r = 0.875;
  for (const k of L) k.inc += dInc * (k.t <= 2 ? 1 : k.t < 2.5 ? 0.7 : k.t < 3 ? 0.35 : 0);
  const q0 = tronc(cos, k0), mans = (f: number) => q0.c.clone().add(V(0.02, -Math.cos(f * G) * r, Math.sin(f * G) * r).multiplyScalar(q0.arm).applyQuaternion(q0.q3)); let a = INC - 6, b = INC + 26;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (mans(m).y - SOBRE * v0.y < TERRA - llarg * v0.y) a = m; else b = m; }
  const g0 = mans((a + b) / 2), escala = lim((g0.y - SOBRE * v0.y - TERRA) / (-llarg * v0.y), 0.86 * base, 1.16 * base), cap = V(...CONTACTE).applyAxisAngle(V(1, 0, 0), ((90 - LIE[PAL]) * Math.PI) / 180).add(V(0, -llarg, 0)).multiplyScalar(escala);
  // El grip (origen del pal) surt una mica per sobre de la mà de davant
  const posaMans = (k: Clau, origen: T.Vector3, v: T.Vector3) => { const q = tronc(cos, k), m = origen.clone().addScaledVector(v, SOBRE).sub(q.c).applyQuaternion(q.q3.clone().invert()).divideScalar(q.arm), d = V(m.x - k.mx, m.y - k.my, m.z - k.mz); k.mx = m.x; k.my = m.y; k.mz = m.z; return d; };
  const pilota = V(sep * BOLA, R_BOLA + TEE, 0), contacte = (M: T.Matrix4) => cap.clone().applyMatrix4(M);
  // Col·locat: la cara darrere mateix de la bola
  const o0 = V(pilota.x - R_BOLA - 0.1, 0, 0).sub(contacte(M0)); o0.y = TERRA + escala * llarg * -v0.y; o0.z = g0.z - v0.z * SOBRE; const bola = V(pilota.x, pilota.y, o0.z + contacte(M0).z); posaMans(k0, o0, v0);
  // Impacte: la cara, quadrada, toca la bola. Les claus del costat s'hi acosten perquè no hi hagi cap estrebada
  const kI = L.find((k) => k.t === 2)!, vI = varaDe(kI), MI = marcPal(vI, PLA, 0), oI = V(bola.x - R_BOLA, bola.y, bola.z).sub(contacte(MI)), d = posaMans(kI, oI, vI);
  for (const k of L) { const w = { 1.5: 0.2, 1.7: 0.5, 1.86: 0.85, 2.25: 0.7, 2.55: 0.25 }[k.t] ?? 0; k.mx += d.x * w; k.my += d.y * w; k.mz += d.z * w; }
  const k3 = L.find((k) => k.t === 0.3)!; k3.mx += (k0.mx - 0.03) * 0.7; k3.my += (k0.my + 0.72) * 0.8; k3.mz += (k0.mz - 0.6) * 0.8;

  // Braç de davant estirat de la sortida a l'impacte: la distància de l'espatlla a la mà no s'escurça en pujar
  const ESP = cos.repos['bra.L']!.x * 0.7, esq = (q: ReturnType<typeof tronc>) => q.c.clone().add(V(ESP, 0, 0).applyQuaternion(q.q3)), maDe = (k: Clau, q: ReturnType<typeof tronc>) => q.c.clone().add(V(k.mx, k.my, k.mz).multiplyScalar(q.arm).applyQuaternion(q.q3)), dist = (k: Clau) => { const q = tronc(cos, k); return maDe(k, q).distanceTo(esq(q)); }, D0 = dist(k0), DI = dist(kI);
  let frena = 1; const posa = (s: number): PosturaPal => {
    const t = moment(s, TEMPO, frena), k = mostra(L, t);
    // Rutina: mira l'objectiu, torna a la bola i belluga el pal per treure tensió dels canells
    if (s < 0) { k.cap += 58 * suau((s + 2.1) / 0.45) * suau((-1.05 - s) / 0.4); k.vb += 13 * suau((s + 1.0) / 0.3) * suau((-0.3 - s) / 0.35); }
    const q = tronc(cos, k), vara = varaDe(k); let ma = maDe(k, q);
    if (t > 0 && t < 2) { const E = esq(q), v = ma.clone().sub(E), l = v.length(); ma = E.add(v.multiplyScalar(1 + ((D0 * 1.075 + (DI - D0 * 1.075) * suau((t - 1.5) / 0.5)) / l - 1) * suau(t / 0.25) * suau((2 - t) / 0.14) * (1 - 0.35 * suau((t - 0.8) / 0.2) * suau((1.3 - t) / 0.3)))); }
    // El cap del pal no entra mai a terra
    const M = marcPal(vara, PLA, k.cara), o = ma.clone().addScaledVector(vara, -SOBRE), baix = o.y - escala * llarg * -vara.y; if (baix < TERRA - 0.02) ma.y += TERRA - 0.02 - baix;
    const ei = esq(q), ed = q.c.clone().add(V(-ESP, 0, 0).applyQuaternion(q.q3)), p2 = ma.clone().addScaledVector(vara, ENTRE), avall = V(0, -1, -0.15).applyQuaternion(q.q3);
    return { grip: ma.clone().addScaledVector(vara, -SOBRE), vara, cara: new T.Vector3().setFromMatrixColumn(M, 0), postura: {
      maluc: q.maluc, malucGir: q.mal, tronc: q.pit, mira: new T.Euler((k.inc * 0.92 + (k.cap > 30 ? -8 : 4)) * G, k.cap * G, k.cost * 0.4 * G),
      peus: [{ x: sep, z: 0, gir: 0.3, talo: 0 }, { x: -sep, z: 0, gir: k.gir, talo: k.talo }],
      mans: [{ punt: ma, eix: vara, dits: ma.clone().sub(ei).normalize(), colze: avall.clone().add(V(0.35, 0, 0).applyQuaternion(q.q3)) }, { punt: p2, eix: vara, dits: p2.clone().sub(ed).normalize(), colze: avall.clone().add(V(-0.45, 0, -0.2).applyQuaternion(q.q3)) }],
    } };
  };
  // Després de la bola el pal segueix gairebé amb la mateixa velocitat: es mesura la d'abans i s'hi ajusta la frenada
  const impacte = TEMPO.pujada + TEMPO.baixada, vel = (a: number, b: number) => { const f = (x: number) => { const p = posa(x); return cap.clone().applyMatrix4(marcaPal(p.vara, p.cara)).add(p.grip); }; return f(a).distanceTo(f(b)); }; frena = Math.max(1, (0.96 * vel(impacte - 0.002, impacte - 1e-6)) / vel(impacte + 1e-6, impacte + 0.002));
  return { escala, bola, cap, posa, dura: impacte + TEMPO.final, impacte };
}
/** On és el punt de la cara que pica la bola */
export const puntCara = (w: Swing, p: PosturaPal) => w.cap.clone().applyMatrix4(marcaPal(p.vara, p.cara)).add(p.grip);

/** Angles de la cadena en un instant, en graus. Serveixen per comprovar el moviment. */
export function cadena(w: Swing, s: number) {
  const p = w.posa(s), q = new T.Quaternion().setFromEuler(p.postura.tronc), pla = (v: T.Vector3) => Math.atan2(v.x, -v.y) / G, braç = p.postura.mans[0]!.dits;
  return { maluc: p.postura.malucGir.y / G, pit: p.postura.tronc.y / G, xFactor: Math.abs(p.postura.tronc.y - p.postura.malucGir.y) / G, braç: pla(braç), canell: braç.angleTo(p.vara) / G, cara: puntCara(w, p), dreta: q };
}
