import type { Posicions, Punt } from '../tipus';
import { avanca, distancia, pla, rumb } from './geo';

/** Relleu preprocessat per camp (eines/relleu.py) a partir del model d'elevacions de l'ICGC, LiDAR 2021-2023, CC BY 4.0. */
export type Graella = { lat: number; lng: number; dlat: number; dlng: number; nx: number; ny: number; z: Float32Array };
export type Relleu = { terreny: Graella; greens: Map<string, Graella> };
type Meta = { lat: number; lng: number; dlat: number; dlng: number; nx: number; ny: number; base: number; unitat: number };

export function llegeixRelleu(b: ArrayBuffer): Relleu {
  const mida = new DataView(b).getUint32(0, true), cap = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, mida))) as { v: number; terreny: Meta; greens: (Meta & { r: string; n: number })[] };
  if (cap.v !== 1) throw new Error('relleu');
  let o = 4 + mida;
  const llegeix = (m: Meta): Graella => {
    const n = m.nx * m.ny, d = new Int16Array(b, o, n), z = new Float32Array(n);
    o += n * 2;
    for (let i = 0, a = 0; i < n; i++) { a += d[i]!; z[i] = m.base + a * m.unitat; }
    return { lat: m.lat, lng: m.lng, dlat: m.dlat, dlng: m.dlng, nx: m.nx, ny: m.ny, z };
  };
  const terreny = llegeix(cap.terreny), greens = new Map(cap.greens.map((g) => [`${g.r}:${g.n}`, llegeix(g)]));
  const buit = new Uint8Array(b, o);
  for (let i = 0; i < terreny.z.length; i++) if ((buit[i >> 3]! >> (7 - (i & 7))) & 1) terreny.z[i] = NaN;
  return { terreny, greens };
}
/** Interpolació bilineal. null fora de la graella o on no hi ha dada. */
export function alcadaG(g: Graella, p: Punt): number | null {
  const y = (p.lat - g.lat) / g.dlat, x = (p.lng - g.lng) / g.dlng, i = Math.floor(y), j = Math.floor(x);
  if (i < 0 || j < 0 || i >= g.ny - 1 || j >= g.nx - 1) return null;
  const a = y - i, b = x - j, k = i * g.nx + j;
  const z = (g.z[k]! * (1 - b) + g.z[k + 1]! * b) * (1 - a) + (g.z[k + g.nx]! * (1 - b) + g.z[k + g.nx + 1]! * b) * a;
  return Number.isNaN(z) ? null : z;
}
export const alcada = (r: Relleu, p: Punt) => alcadaG(r.terreny, p);
export function desnivell(r: Relleu, a: Punt, b: Punt): number | null { const x = alcada(r, a), y = alcada(r, b); return x === null || y === null ? null : y - x; }

export type PuntPerfil = { m: number; z: number };
/** Perfil per una línia de punts, amb una mostra cada 4 m. */
export function perfil(r: Relleu, linia: Punt[], pas = 4): PuntPerfil[] {
  const o: PuntPerfil[] = [];
  let abans = 0;
  for (let i = 1; i < linia.length; i++) {
    const a = linia[i - 1]!, b = linia[i]!, d = distancia(a, b), n = Math.max(1, Math.round(d / pas));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) { const t = k / n, z = alcada(r, { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }); if (z !== null) o.push({ m: abans + d * t, z }); }
    abans += d;
  }
  return o;
}

export type Pendent = Punt & { pct: number; /** cap on baixa, en graus des del nord */ rumb: number };
/** Pla de mínims quadrats en un cercle: el pendent i cap on baixa. Resisteix el soroll de cel·les soltes. */
export function pendentA(g: Graella, p: Punt, radi: number): { pct: number; rumb: number; soroll: number } | null {
  const o = pla({ lat: g.lat, lng: g.lng }, { lat: g.lat + g.dlat, lng: g.lng + g.dlng }), ry = Math.ceil(radi / o.n), rx = Math.ceil(radi / o.e);
  const cy = (p.lat - g.lat) / g.dlat, cx = (p.lng - g.lng) / g.dlng, i0 = Math.round(cy), j0 = Math.round(cx);
  let n = 0, se = 0, sn = 0, sz = 0, see = 0, snn = 0, sen = 0, sez = 0, snz = 0, szz = 0;
  for (let i = i0 - ry; i <= i0 + ry; i++) for (let j = j0 - rx; j <= j0 + rx; j++) {
    const e = (j - cx) * o.e, k = (i - cy) * o.n;
    if (e * e + k * k > radi * radi) continue;
    if (i < 0 || j < 0 || i >= g.ny || j >= g.nx) return null;
    const z0 = g.z[i * g.nx + j]!; if (Number.isNaN(z0)) return null;
    const z = z0 - g.z[i0 * g.nx + j0]!;
    n++; se += e; sn += k; sz += z; see += e * e; snn += k * k; sen += e * k; sez += e * z; snz += k * z; szz += z * z;
  }
  if (n < 6) return null;
  const A = see - (se * se) / n, B = snn - (sn * sn) / n, C = sen - (se * sn) / n, D = sez - (se * sz) / n, E = snz - (sn * sz) / n, det = A * B - C * C;
  if (det <= 0) return null;
  const a = (D * B - E * C) / det, b = (E * A - D * C) / det, res = szz - (sz * sz) / n - a * D - b * E;
  return { pct: Math.hypot(a, b) * 100, rumb: ((Math.atan2(-a, -b) * 180) / Math.PI + 360) % 360, soroll: Math.sqrt(Math.max(0, res) / n) };
}

/**
 * Validació del green, feta el 22/12/2026 amb 36 greens i 180 punts mesurats per dos vols LiDAR independents
 * (Catalunya 2021-2023 i Àrea Metropolitana 2022): amb cercles de 2 m de radi els pendents difereixen 0,42 % de mitjana quadràtica
 * i en el 90 % dels punts menys de 0,5 %; la direcció, 7° o menys quan el pendent passa del 2 %.
 * Per això es dibuixen amb 2 m de radi i en passos de l'1,5 %, mai ondulacions més petites.
 */
export const RADI_GREEN = 2;
/** A cada green: si la superfície no s'assembla a un green (soroll o pendents de talús), no es dibuixa. */
export function pendentsGreen(g: Graella, dins: (p: Punt) => boolean): Pendent[] | null {
  const o: Pendent[] = []; let soroll = 0, forts = 0;
  for (let i = 2; i < g.ny - 2; i += 2) for (let j = 2; j < g.nx - 2; j += 2) {
    const p = { lat: g.lat + i * g.dlat, lng: g.lng + j * g.dlng };
    if (!dins(p)) continue;
    const s = pendentA(g, p, RADI_GREEN); if (!s) continue;
    o.push({ ...p, pct: s.pct, rumb: s.rumb }); soroll += s.soroll; if (s.pct > 12) forts++;
  }
  if (o.length < 15 || soroll / o.length > 0.04 || forts / o.length > 0.2) return null;
  return o;
}

/**
 * Angle de caiguda segons la distància, en graus. Valors rodons de les mitjanes de professionals publicades per TrackMan
 * (driver, uns 38°; ferros mitjans, uns 49°; wedges, uns 52°). Amb un aficionat pot variar.
 */
export function angleCaiguda(m: number): number { const t: [number, number][] = [[90, 52], [130, 51], [160, 49], [190, 45], [230, 39]]; if (m <= t[0]![0]) return 52; for (let i = 1; i < t.length; i++) if (m <= t[i]![0]) { const [a, b] = t[i - 1]!, [c, d] = t[i]!; return b + ((d - b) * (m - a)) / (c - a); } return 38; }
export type Ajust = { total: number; perDesnivell: number; perVent: number; angle: number; contra: number };
/**
 * «Juga com a»: metres reals, més el desnivell dividit per la tangent de l'angle de caiguda, més el vent.
 * Vent: regla aproximada d'un 1 % per cada milla per hora en contra i un 0,5 % a favor (0,62 % i 0,31 % per km/h).
 * `angleVent`: 0 de cara, 180 d'esquena.
 */
export function distanciaAjustada(metres: number, dz: number, vent: { kmh: number; angle: number } | null): Ajust {
  const angle = angleCaiguda(metres), perDesnivell = dz / Math.tan((angle * Math.PI) / 180);
  const contra = vent ? vent.kmh * Math.cos((vent.angle * Math.PI) / 180) : 0, perVent = metres * contra * (contra > 0 ? 0.0062 : 0.0031);
  return { total: Math.max(0, metres + perDesnivell + perVent), perDesnivell, perVent, angle, contra };
}

export type Contorn = { t: 'g' | 'c' | 'b' | 'a' | 't'; p: Punt[] };
export const llegeixContorns = (j: { lat: number; lng: number; f: (string | number)[][] }): Contorn[] => j.f.map(([t, ...c]) => ({ t: t as Contorn['t'], p: Array.from({ length: c.length / 2 }, (_, i) => ({ lat: j.lat + Number(c[i * 2]) / 1e6, lng: j.lng + Number(c[i * 2 + 1]) / 1e6 })) }));
export function dinsDe(poli: Punt[], q: Punt): boolean {
  let d = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) { const a = poli[i]!, b = poli[j]!; if (a.lat > q.lat !== b.lat > q.lat && q.lng < ((b.lng - a.lng) * (q.lat - a.lat)) / (b.lat - a.lat) + a.lng) d = !d; }
  return d;
}

const cau = new Map<string, Promise<unknown>>();
function unCop<T>(clau: string, f: () => Promise<T>): Promise<T> { let p = cau.get(clau) as Promise<T> | undefined; if (!p) { p = f(); p.catch(() => cau.delete(clau)); cau.set(clau, p); } return p; }
export async function descomprimeix(r: Response): Promise<ArrayBuffer> {
  if (!r.ok || !r.body) throw new Error(String(r.status));
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const URL_ = (c: string) => `${import.meta.env.BASE_URL}${c}`;
/** null si el camp no en té o si no hi ha connexió i encara no s'havia baixat. */
export const carregaRelleu = (campId: string) => unCop(`r:${campId}`, async () => llegeixRelleu(await descomprimeix(await fetch(URL_(`relleu/${campId}.bin`))))).catch(() => null);
export const carregaContorns = (campId: string) => unCop(`c:${campId}`, async () => { const r = await fetch(URL_(`contorns/${campId}.json`)); if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error('no'); return llegeixContorns(await r.json()); }).catch(() => [] as Contorn[]);
export type Arbre = Punt & { alt: number };
export const carregaArbres = (campId: string) => unCop(`a:${campId}`, async () => {
  const b = await descomprimeix(await fetch(URL_(`arbres/${campId}.bin`))), v = new DataView(b), d = [0, 8, 16, 24].map((o) => v.getFloat64(o, true)), u = new Uint16Array(b, 32);
  return Array.from({ length: u.length / 3 }, (_, i): Arbre => ({ lng: d[1]! + u[i * 3]! * d[3]!, lat: d[0]! + u[i * 3 + 1]! * d[2]!, alt: u[i * 3 + 2]! / 10 }));
}).catch(() => [] as Arbre[]);

/** Línia de joc probable d'un forat: del tee al green passant pel mig del carrer. */
export function liniaJoc(pos: Posicions, contorns: Contorn[], par: number): Punt[] {
  if (!pos.tee || !pos.centre) return [];
  const d = distancia(pos.tee, pos.centre), r = rumb(pos.tee, pos.centre), c = contorns.filter((x) => x.t === 'c'), o: Punt[] = [pos.tee];
  if (par >= 4 && c.length) for (const t of d > 380 ? [0.35, 0.55, 0.75] : [0.45, 0.7]) {
    const q = avanca(pos.tee, r, d * t), l: number[] = [];
    for (let s = -75; s <= 75; s += 5) if (c.some((x) => dinsDe(x.p, avanca(q, r + 90, s)))) l.push(s);
    // El grup de mostres seguides més a prop de la línia
    const grups: number[][] = []; for (const s of l) { const g = grups.at(-1); if (g && s - g.at(-1)! <= 5) g.push(s); else grups.push([s]); }
    const m = grups.map((g) => (g[0]! + g.at(-1)!) / 2).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    if (m !== undefined) o.push(avanca(q, r + 90, m));
  }
  o.push(pos.centre);
  return o;
}

/** Baixa el que cal per jugar en un camp encara que després no hi hagi cobertura. Es fa quan el telèfon està quiet. */
export function preparaCamp(campId: string) { const f = () => { if (navigator.onLine) void Promise.all([carregaRelleu(campId), carregaContorns(campId), carregaArbres(campId)]); }; if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1500); }

/** Color de cada pendent, compartit pels plànols i el 3D */
export const TRAMS: [number, string][] = [[3, '#ffe28c'], [6, '#ffb74a'], [10, '#ee6f2d'], [16, '#a81e1a']];
export const colorPendent = (p: number): string | null => TRAMS.reduce<string | null>((c, [m, x]) => (p >= m ? x : c), null);
