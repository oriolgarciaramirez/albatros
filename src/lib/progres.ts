import type { MetricaObjectiu, Objectiu, Pal, Ronda, TipusCamp } from '../tipus';
import { activitat } from './activitat';
import { metresCop, triaCops } from './cops';
import { resum, type Indicador } from './estadistiques';
import { nombre, respectePar } from './format';
import { tr } from './i18n';
import { foratsDeRonda, gir, jugat, totals, troba } from './ronda';

const meu = (r: Ronda) => r.jugadors.find((j) => j.jo)!;

// ---------- Comparar dues rondes

/** `millor`: qui surt guanyant, o null si no es pot dir. Només es comparen dades que hi són a totes dues. */
export type FilaCompara = { nom: string; a: string; b: string; millor: 'a' | 'b' | null };
export type ForatCompara = { numero: number; par: number; a: number | null; b: number | null };
export function comparaRondes(a: Ronda, b: Ronda): { files: FilaCompara[]; forats: ForatCompara[] | null; mateixosForats: boolean } {
  const ta = totals(a, meu(a)), tb = totals(b, meu(b)), ra = resum([a]), rb = resum([b]), mateixosForats = a.foratsJugats.length === b.foratsJugats.length && ta.complet && tb.complet, files: FilaCompara[] = [];
  const posa = (nom: string, x: number | null, y: number | null, f: (v: number) => string, baix: boolean, just = true) => { if (x === null && y === null) return; files.push({ nom, a: x === null ? '–' : f(x), b: y === null ? '–' : f(y), millor: !just || x === null || y === null || Math.abs(x - y) < 1e-9 ? null : x < y === baix ? 'a' : 'b' }); };
  const p = (x: number) => `${nombre(x)} %`, i = (x: Indicador) => x.valor, putts = (r: Ronda) => { const l = foratsDeRonda(r).map((f) => troba(r, meu(r).id, f.numero)).filter(jugat); return l.length && l.every((x) => x.putts !== null) ? l.reduce((s, x) => s + x.putts!, 0) : null; };
  posa(tr`Cops`, ta.cops || null, tb.cops || null, String, true, mateixosForats && !ta.aixecades && !tb.aixecades);
  posa(tr`Respecte al par`, ta.jugats > ta.aixecades ? ta.respecte : null, tb.jugats > tb.aixecades ? tb.respecte : null, respectePar, true, mateixosForats && !ta.aixecades && !tb.aixecades);
  posa(tr`Punts Stableford`, ta.jugats ? ta.punts : null, tb.jugats ? tb.punts : null, String, false, mateixosForats);
  posa(tr`Putts`, putts(a), putts(b), String, true, mateixosForats);
  posa(tr`Greens en regulació`, i(ra.gir), i(rb.gir), p, false); posa(tr`Carrers`, i(ra.carrers), i(rb.carrers), p, false); posa(tr`Scrambling`, i(ra.scrambling), i(rb.scrambling), p, false); posa(tr`Tres putts`, i(ra.tresPutts), i(rb.tresPutts), p, true);
  const pen = (r: Ronda) => { const l = foratsDeRonda(r).map((f) => troba(r, meu(r).id, f.numero)?.penalitats ?? null).filter((x) => x !== null); return l.length ? l.reduce((s, x) => s + x, 0) : null; }; posa(tr`Penalitats`, pen(a), pen(b), String, true, mateixosForats);
  const birdies = (r: Ronda) => foratsDeRonda(r).filter((f) => { const x = troba(r, meu(r).id, f.numero); return x?.cops != null && x.cops < f.par; }).length; posa(tr`Birdies o millor`, birdies(a), birdies(b), String, false, mateixosForats);
  const min = (r: Ronda) => { const x = activitat(r, null, Date.now()); return r.acabada && x.rellotge && x.durada > 6e4 ? x.durada / 6e4 : null; }; posa(tr`Durada (min)`, min(a), min(b), (x) => nombre(x), true, false);
  const mateix = a.campId === b.campId && a.recorregutId === b.recorregutId;
  return { files, mateixosForats, forats: !mateix ? null : foratsDeRonda(a).flatMap((f) => { const x = troba(a, meu(a).id, f.numero), y = troba(b, meu(b).id, f.numero); return b.foratsJugats.includes(f.numero) ? [{ numero: f.numero, par: f.par, a: x?.cops ?? null, b: y?.cops ?? null }] : []; }) };
}

// ---------- Rendiment forat a forat

export type RendimentForat = { numero: number; par: number; vegades: number; /** Mitjana sobre el par. Les boles aixecades compten com a doble bogey */ sobrePar: number; millor: number | null; gir: number | null; putts: number | null };
export function rendimentForats(rs: Ronda[], campId: string, recorregutId: string): RendimentForat[] {
  const m = new Map<number, { par: number; d: number[]; c: number[]; g: boolean[]; p: number[] }>();
  for (const r of rs) if (r.campId === campId && r.recorregutId === recorregutId) for (const f of foratsDeRonda(r)) {
    const x = troba(r, meu(r).id, f.numero); if (!jugat(x)) continue; const n = r.copia.recorregut.dobleVolta && f.numero > 9 ? f.numero - 9 : f.numero, o = m.get(n) ?? { par: f.par, d: [], c: [], g: [], p: [] };
    o.d.push(x.cops === null ? 2 : x.cops - f.par); if (x.cops !== null) o.c.push(x.cops); const g = gir(x, f.par); if (g !== null) o.g.push(g); if (x.putts !== null) o.p.push(x.putts); m.set(n, o);
  }
  const mit = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  return [...m].sort((a, b) => a[0] - b[0]).map(([numero, o]) => ({ numero, par: o.par, vegades: o.d.length, sobrePar: mit(o.d)!, millor: o.c.length ? Math.min(...o.c) : null, gir: o.g.length ? (o.g.filter(Boolean).length / o.g.length) * 100 : null, putts: mit(o.p) }));
}

// ---------- Objectius

export const RONDES_OBJECTIU = 5;
export const METRIQUES: { id: MetricaObjectiu; baix: boolean; pas: number; min: number; max: number; pct: boolean; golf?: boolean }[] = [
  { id: 'respecte18', baix: true, pas: 1, min: -10, max: 72, pct: false }, { id: 'puttsRonda', baix: true, pas: 1, min: 18, max: 60, pct: false }, { id: 'gir', baix: false, pas: 5, min: 0, max: 100, pct: true }, { id: 'carrers', baix: false, pas: 5, min: 0, max: 100, pct: true, golf: true },
  { id: 'scrambling', baix: false, pas: 5, min: 0, max: 100, pct: true }, { id: 'tresPutts', baix: true, pas: 5, min: 0, max: 100, pct: true }, { id: 'penalitats', baix: true, pas: 1, min: 0, max: 20, pct: false },
];
export const nomMetrica = (m: MetricaObjectiu): string => ({ respecte18: tr`Cops sobre el par, cada 18 forats`, puttsRonda: tr`Putts per ronda`, gir: tr`Greens en regulació`, carrers: tr`Carrers agafats`, scrambling: tr`Scrambling`, tresPutts: tr`Forats amb tres putts`, penalitats: tr`Penalitats cada 18 forats` })[m];
/** Valor actual: les últimes cinc rondes d'aquest tipus de camp. */
export function valorMetrica(rs: Ronda[], m: MetricaObjectiu, tipus: TipusCamp): { valor: number | null; rondes: number } { const l = rs.filter((r) => r.estat === 'acabada' && r.copia.tipus === tipus).sort((a, b) => b.data.localeCompare(a.data)).slice(0, RONDES_OBJECTIU); return { valor: resum(l)[m].valor, rondes: l.length }; }
/** De 0 a 1. Si se'n va més enrere que a l'inici, és 0; mai un número negatiu que no diu res. */
export function progresObjectiu(o: Objectiu, ara: number | null): { fet: boolean; part: number } | null {
  if (ara === null) return null; const baix = METRIQUES.find((m) => m.id === o.metrica)!.baix, fet = baix ? ara <= o.meta : ara >= o.meta, tram = o.meta - o.inici;
  return { fet, part: fet ? 1 : Math.abs(tram) < 1e-9 ? 0 : Math.max(0, Math.min(0.99, (ara - o.inici) / tram)) };
}

// ---------- On cauen els cops

export type CopMapa = { lat: number; lng: number; palId: string | null; metres: number; numero: number; rondaId: string };
/** Final de cada cop mesurat en un camp, sense els que el GPS no va situar bé. */
export function copsDelCamp(rs: Ronda[], campId: string, recorregutId: string, numero: number | null, pal: Pick<Pal, 'id'> | null): CopMapa[] {
  return rs.filter((r) => r.campId === campId && r.recorregutId === recorregutId).flatMap((r) => triaCops(r.cops).filter((x) => !x.descart).map((x) => ({ r, c: x.cop }))).map(({ r, c }) => ({ lat: c.final.lat, lng: c.final.lng, palId: c.palId, metres: metresCop(c), numero: r.copia.recorregut.dobleVolta && c.numeroForat > 9 ? c.numeroForat - 9 : c.numeroForat, rondaId: r.id })).filter((c) => (numero === null || c.numero === numero) && (!pal || c.palId === pal.id));
}
