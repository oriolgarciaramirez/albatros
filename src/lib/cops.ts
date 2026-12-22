import type { Cop, Pal, Posicions, Punt, Ronda } from '../tipus';
import { avanca, distancia, rumb } from './geo';

/** Més enllà d'això una lectura no serveix per saber quant fa un pal */
export const PRECISIO_BONA = 15;
export const MIN_COPS_ELLIPSE = 8;
export type Lectura = Punt & { precisio: number; quan: number };
export type PosicioGps = Lectura & { lectures: number; quiet: boolean };

/**
 * Mitjana de les lectures mentre el telèfon està quiet. Si es mou, torna a començar des de l'última.
 * La precisió que en surt és la mitjana de les lectures, no una de millor: els errors del GPS s'assemblen
 * entre ells durant minuts i fer-ne la mitjana només treu el tremolor, no el desplaçament.
 */
export function filtraGps(abans: PosicioGps | null, l: Lectura): PosicioGps {
  const nova: PosicioGps = { ...l, lectures: 1, quiet: false };
  if (!abans || l.quan - abans.quan > 15_000) return nova;
  if (distancia(abans, l) > Math.min(8, Math.max(3, l.precisio * 0.6))) return nova;
  // Una lectura molt pitjor que les anteriors no hi ha d'entrar
  if (l.precisio > abans.precisio * 2.5 && abans.lectures >= 3) return { ...abans, quan: l.quan };
  const n = Math.min(abans.lectures, 29), pa = n / abans.precisio ** 2, pl = 1 / l.precisio ** 2, s = pa + pl;
  return {
    lat: (abans.lat * pa + l.lat * pl) / s, lng: (abans.lng * pa + l.lng * pl) / s,
    precisio: (abans.precisio * n + l.precisio) / (n + 1), quan: l.quan, lectures: abans.lectures + 1, quiet: abans.lectures + 1 >= 3,
  };
}

/** Component al llarg i de costat (positiu a la dreta) d'un cop respecte a on s'apuntava. */
export function desviacio(c: Pick<Cop, 'inici' | 'final'>, objectiu: Punt): { llarg: number; costat: number; angle: number } {
  const d = distancia(c.inici, c.final), a = ((rumb(c.inici, c.final) - rumb(c.inici, objectiu) + 540) % 360) - 180, r = (a * Math.PI) / 180;
  return { llarg: d * Math.cos(r), costat: d * Math.sin(r), angle: a };
}

/** Metres que valen: els del làser si s'han escrit, si no els del GPS o el mapa */
export const metresCop = (c: Cop) => c.metresLaser ?? c.metres;
const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2) : NaN; };

export type Descart = 'a_ma' | 'precisio' | 'impossible' | 'fora_de_serie';
export type CopTriat = { cop: Cop; metres: number; descart: Descart | null };
/**
 * Separa els cops que serveixen dels que no. Es descarten els que l'usuari ha tret, els de GPS poc precís,
 * els impossibles i, a partir de 5 bons, els que són molt lluny de la resta (3,5 desviacions robustes, i almenys 20 m o el 20 %).
 */
export function triaCops(cops: Cop[], pal?: Pick<Pal, 'tipus'>): CopTriat[] {
  const max = pal && ['wedge'].includes(pal.tipus) ? 200 : 380;
  const t = cops.map((cop): CopTriat => {
    const metres = metresCop(cop);
    const descart: Descart | null = cop.noCompta ? 'a_ma' : cop.metresLaser == null && cop.precisio > PRECISIO_BONA ? 'precisio' : metres < 5 || metres > max ? 'impossible' : null;
    return { cop, metres, descart };
  });
  const bons = t.filter((x) => !x.descart).map((x) => x.metres);
  if (bons.length >= 5) {
    const m = mediana(bons), mad = 1.4826 * mediana(bons.map((x) => Math.abs(x - m))), marge = Math.max(3.5 * mad, 20, m * 0.2);
    for (const x of t) if (!x.descart && Math.abs(x.metres - m) > marge) x.descart = 'fora_de_serie';
  }
  return t;
}

export type Ellipse = { llarg: number; costat: number; a: number; b: number; angle: number; cops: number };
/** El·lipse que inclou uns 3 de cada 4 cops, suposant una dispersió normal. Calen 8 cops amb objectiu conegut. */
export function ellipse(p: { llarg: number; costat: number }[]): Ellipse | null {
  const n = p.length;
  if (n < MIN_COPS_ELLIPSE) return null;
  const ml = p.reduce((s, x) => s + x.llarg, 0) / n, mc = p.reduce((s, x) => s + x.costat, 0) / n;
  let vl = 0, vc = 0, k = 0;
  for (const x of p) { vl += (x.llarg - ml) ** 2; vc += (x.costat - mc) ** 2; k += (x.llarg - ml) * (x.costat - mc); }
  vl /= n - 1; vc /= n - 1; k /= n - 1;
  const m = (vl + vc) / 2, d = Math.hypot((vl - vc) / 2, k), f = Math.sqrt(-2 * Math.log(1 - 0.75));
  return { llarg: ml, costat: mc, a: f * Math.sqrt(m + d), b: f * Math.sqrt(Math.max(0, m - d)), angle: 0.5 * Math.atan2(2 * k, vl - vc), cops: n };
}
/** Contorn de l'el·lipse sobre el terreny, jugant des de `des` cap a `cap`. */
export function contornEllipse(e: Ellipse, des: Punt, cap: Punt, punts = 48): Punt[] {
  const r = rumb(des, cap);
  return Array.from({ length: punts + 1 }, (_, i) => {
    const t = (i / punts) * 2 * Math.PI, x = e.a * Math.cos(t), y = e.b * Math.sin(t);
    const l = e.llarg + x * Math.cos(e.angle) - y * Math.sin(e.angle), c = e.costat + x * Math.sin(e.angle) + y * Math.cos(e.angle);
    return avanca(des, r + (Math.atan2(c, l) * 180) / Math.PI, Math.hypot(l, c));
  });
}

/** On apuntava el cop: el punt que es va marcar al mapa o, si no, el green. Amb més de 35° de diferència es jugava cap a un altre lloc. */
export function objectiuCop(c: Cop, r: Ronda): Punt | null {
  const o = c.objectiu ?? r.copia.recorregut.forats.find((f) => f.numero === (r.copia.recorregut.dobleVolta && c.numeroForat > 9 && !r.copia.recorregut.forats.some((x) => x.numero === c.numeroForat) ? c.numeroForat - 9 : c.numeroForat))?.posicions?.centre ?? null;
  return o && distancia(c.inici, o) > 20 && Math.abs(desviacio(c, o).angle) <= 35 ? o : null;
}

export type DadesPal = {
  tots: number; bons: number; descartats: CopTriat[];
  tipica: number | null; mitjana: number | null; dispersio: number | null; min: number | null; max: number | null;
  punts: { llarg: number; costat: number }[]; ellipse: Ellipse | null;
};
export function dadesPal(rs: Ronda[], pal: Pick<Pal, 'id' | 'tipus'>, minim = 5): DadesPal {
  const amb = rs.flatMap((r) => r.cops.filter((c) => c.palId === pal.id).map((cop) => ({ cop, r })));
  const t = triaCops(amb.map((x) => x.cop), pal), m = t.filter((x) => !x.descart).map((x) => x.metres), n = m.length;
  const punts = t.flatMap((x, i) => { if (x.descart) return []; const o = objectiuCop(x.cop, amb[i]!.r); if (!o) return []; const d = desviacio(x.cop, o), k = x.metres / (x.cop.metres || 1); return [{ llarg: d.llarg * k, costat: d.costat * k }]; });
  const be = n >= minim, mitjana = be ? m.reduce((a, b) => a + b, 0) / n : null;
  return {
    tots: t.length, bons: n, descartats: t.filter((x) => x.descart),
    tipica: be ? mediana(m) : null, mitjana, dispersio: mitjana === null ? null : Math.sqrt(m.reduce((a, b) => a + (b - mitjana) ** 2, 0) / (n - 1)),
    min: be ? Math.min(...m) : null, max: n ? Math.max(...m) : null, punts, ellipse: ellipse(punts),
  };
}

export type Esglao = { pal: Pal; metres: number; mesurat: boolean; dispersio: number | null };
export type Salt = { llarg: Esglao; curt: Esglao; metres: number; tipus: 'buit' | 'solapament' | 'be' };
/**
 * Escala de distàncies de la bossa i el que hi ha entre un pal i el següent.
 * Buit: més de 20 m i més d'un 12 % de la distància. Solapament: menys de 6 m.
 */
export function escala(pals: Pal[], rs: Ronda[]): { esglaons: Esglao[]; salts: Salt[]; sense: Pal[] } {
  const actius = pals.filter((p) => p.actiu && p.tipus !== 'putter');
  const esglaons = actius.flatMap((pal): Esglao[] => {
    const d = dadesPal(rs, pal);
    return d.tipica !== null ? [{ pal, metres: d.tipica, mesurat: true, dispersio: d.dispersio }] : pal.distanciaDeclarada ? [{ pal, metres: pal.distanciaDeclarada, mesurat: false, dispersio: null }] : [];
  }).sort((a, b) => b.metres - a.metres);
  const salts = esglaons.slice(1).map((curt, i): Salt => { const llarg = esglaons[i]!, metres = llarg.metres - curt.metres; return { llarg, curt, metres, tipus: metres < 6 ? 'solapament' : metres > 20 && metres > llarg.metres * 0.12 ? 'buit' : 'be' }; });
  return { esglaons, salts, sense: actius.filter((p) => !esglaons.some((e) => e.pal.id === p.id)) };
}

/** Punts sobre la línia recta al green on quedarien 150, 100 o 50 m per al cop següent. */
export function layups(des: Punt, green: Punt, queden = [150, 100, 50]): { queden: number; metres: number; punt: Punt }[] {
  const d = distancia(des, green), r = rumb(des, green);
  return queden.filter((q) => d - q >= 40).map((q) => ({ queden: q, metres: d - q, punt: avanca(des, r, d - q) }));
}
/** Obstacles entre `des` i el green, del més proper al més llunyà. */
export function obstaclesDavant(des: Punt, pos: Posicions) {
  if (!pos.centre) return [];
  const dc = distancia(des, pos.centre);
  return pos.obstacles.map((o) => ({ ...o, metres: distancia(des, o), queden: distancia(o, pos.centre!) })).filter((o) => o.metres > 8 && o.queden < dc + 25).sort((a, b) => a.metres - b.metres);
}
