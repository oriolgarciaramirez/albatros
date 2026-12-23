import type { Jugador, Ronda } from '../tipus';
import { distancia } from './geo';
import { foratsDeRonda, jugat, resultatBuit, totals, troba } from './ronda';

/** El que passa durant una volta: temps, distància, ritme, ordre de joc i cronologia. Funcions pures. */
export type Rastre = { rondaId: string; /** lat, lng i mil·lisegons, tot seguit */ punts: number[]; metres: number };
const MIN = 60_000;
/** Afegeix una lectura al recorregut fet. Ignora les imprecises, el tremolor quan estàs quiet i els salts impossibles. */
export function afegeixPas(r: Rastre, p: { lat: number; lng: number; precisio: number; quan: number }): Rastre | null {
  if (p.precisio > 25) return null;
  const n = r.punts.length; if (!n) return { ...r, punts: [p.lat, p.lng, p.quan] };
  const d = distancia({ lat: r.punts[n - 3]!, lng: r.punts[n - 2]! }, p), s = (p.quan - r.punts[n - 1]!) / 1000;
  if (d < Math.max(8, p.precisio * 0.8) || s <= 0) return null;
  // Més de 9 m/s no és ningú caminant ni en bugui: després d'un forat sense GPS es reprèn sense comptar el salt
  const salt = d / s > 9 || s > 600;
  return { ...r, punts: [...r.punts, p.lat, p.lng, p.quan], metres: r.metres + (salt ? 0 : d) };
}

export const iniciDe = (r: Ronda) => new Date(r.comencada ?? r.data).getTime();
export type Activitat = { inici: number; fi: number | null; durada: number; fets: number; total: number; queden: number; /** Minuts per forat */ ritme: number | null; /** Si l'hora de començar és real. En una ronda apuntada un altre dia no ho és */ rellotge: boolean; /** Hora prevista d'acabar al ritme actual */ previst: number | null; metres: number | null; minuts: { numero: number; minuts: number }[] };
export function activitat(r: Ronda, rastre: Rastre | null | undefined, ara: number): Activitat {
  const fs = foratsDeRonda(r), jo = r.jugadors.find((j) => j.jo), inici = iniciDe(r), fi = r.acabada ? new Date(r.acabada).getTime() : null, quan = fs.map((f) => { const x = jo && troba(r, jo.id, f.numero); return { numero: f.numero, fet: jugat(x), t: x?.quan ? new Date(x.quan).getTime() : null }; });
  const fets = quan.filter((q) => q.fet).length, ambHora = quan.filter((q): q is typeof q & { t: number } => q.fet && q.t !== null && q.t >= inici).sort((a, b) => a.t - b.t), durada = Math.max(0, (fi ?? ara) - inici), queden = fs.length - fets;
  // El ritme surt dels forats acabats, no del rellotge: aturar-se al bar no l'ha d'espatllar fins que es torna a jugar
  const rellotge = !!r.comencada && durada < 14 * 60 * MIN, ritme = rellotge && ambHora.length >= 2 && ambHora.length === fets ? (ambHora.at(-1)!.t - inici) / MIN / fets : null;
  return { inici, fi, durada, rellotge, fets, total: fs.length, queden, ritme, previst: ritme !== null && !fi && queden ? Math.max(ara, ambHora.at(-1)!.t + queden * ritme * MIN) : null, metres: rastre && rastre.punts.length > 3 ? rastre.metres : null, minuts: !rellotge ? [] : ambHora.map((q, i) => ({ numero: q.numero, minuts: (q.t - (i ? ambHora[i - 1]!.t : inici)) / MIN })) };
}

/** Classificació d'ara mateix. En Stableford mana qui té més punts; a la resta, qui va millor respecte al par. Els que no han jugat, al final. */
export function classificacio(r: Ronda): { j: Jugador; pos: number; empat: boolean; t: ReturnType<typeof totals> }[] {
  const l = r.jugadors.map((j) => ({ j, t: totals(r, j) })), v = (x: (typeof l)[number]) => (!x.t.jugats ? Infinity : r.modalitat === 'stableford' ? -x.t.punts : x.t.respecte + x.t.aixecades * 2);
  l.sort((a, b) => v(a) - v(b) || b.t.jugats - a.t.jugats || a.j.nom.localeCompare(b.j.nom));
  return l.map((x) => ({ ...x, pos: 1 + l.filter((y) => v(y) < v(x)).length, empat: l.filter((y) => v(y) === v(x)).length > 1 }));
}
/** Qui surt primer al tee: l'honor és de qui ha fet menys cops al forat anterior; si hi ha empat, es mira el d'abans. A l'1, l'ordre de la targeta. */
export function ordreTee(r: Ronda, numero: number): Jugador[] {
  const abans = foratsDeRonda(r).map((f) => f.numero); const k = abans.indexOf(numero), previs = k > 0 ? abans.slice(0, k).reverse() : [];
  return r.jugadors.map((j, i) => ({ j, i })).sort((a, b) => { for (const n of previs) { const x = troba(r, a.j.id, n), y = troba(r, b.j.id, n); if (!jugat(x) || !jugat(y)) continue; const d = (x.aixecada ? 99 : x.cops!) - (y.aixecada ? 99 : y.cops!); if (d) return d; } return a.i - b.i; }).map((x) => x.j);
}

export type Fet = { quan: number; tipus: 'inici' | 'forat' | 'cop' | 'fi'; jugador?: Jugador; forat?: number; cops?: number | null; par?: number; metres?: number; palId?: string | null };
/** Cronologia de la volta, del més nou al més antic. */
export function cronologia(r: Ronda): Fet[] {
  const par = new Map(foratsDeRonda(r).map((f) => [f.numero, f.par])), jo = r.jugadors.find((j) => j.jo), o: Fet[] = [{ quan: iniciDe(r), tipus: 'inici' }];
  for (const x of r.resultatsPerForat) { const j = r.jugadors.find((q) => q.id === x.jugadorId); if (j && jugat(x) && x.quan) o.push({ quan: new Date(x.quan).getTime(), tipus: 'forat', jugador: j, forat: x.numero, cops: x.aixecada ? null : x.cops, par: par.get(x.numero) }); }
  for (const c of r.cops) if (c.quan) o.push({ quan: new Date(c.quan).getTime(), tipus: 'cop', jugador: jo, forat: c.numeroForat, metres: c.metresLaser ?? c.metres, palId: c.palId });
  if (r.acabada) o.push({ quan: new Date(r.acabada).getTime(), tipus: 'fi' });
  return o.filter((x) => Number.isFinite(x.quan)).sort((a, b) => b.quan - a.quan);
}
export const horesMinuts = (ms: number) => { const m = Math.floor(ms / MIN), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };

/** Desfà un pas sense tocar el que ha canviat ningú més: només torna enrere els resultats i els cops que aquell pas va moure. */
export function desfaPas(ara: Ronda, abans: Ronda, despres: Ronda): Ronda {
  const clau = (x: { jugadorId: string; numero: number }) => `${x.jugadorId}#${x.numero}`, A = new Map(abans.resultatsPerForat.map((x) => [clau(x), x])), D = new Map(despres.resultatsPerForat.map((x) => [clau(x), x])), R = new Map(ara.resultatsPerForat.map((x) => [clau(x), x]));
  for (const k of new Set([...A.keys(), ...D.keys()])) if (A.get(k) !== D.get(k)) { const v = A.get(k); if (v) R.set(k, v); else if (ara.directe) { const i = k.lastIndexOf('#'); R.set(k, resultatBuit(k.slice(0, i), Number(k.slice(i + 1)))); } else R.delete(k); }
  const ca = new Map(abans.cops.map((c) => [c.id, c])), cd = new Map(despres.cops.map((c) => [c.id, c])); let cops = ara.cops;
  for (const [id] of cd) if (!ca.has(id)) cops = cops.filter((c) => c.id !== id);
  for (const [id, c] of ca) if (cd.get(id) !== c) cops = cops.some((x) => x.id === id) ? cops.map((x) => (x.id === id ? c : x)) : [...cops, c];
  if (cops !== ara.cops) { const ordre = new Map(abans.cops.map((c, i) => [c.id, i])); cops = [...cops].sort((a, b) => (ordre.get(a.id) ?? 1e6) - (ordre.get(b.id) ?? 1e6)); }
  return { ...ara, resultatsPerForat: [...R.values()], cops, foratActual: abans.foratActual };
}

/** Qui és més lluny del green entre els que comparteixen posició ara mateix i són al mateix forat. Fora del tee, és qui juga primer. */
export function mesLluny(ps: { id: string; lat: number | null; lng: number | null; p: number | null; f: number; t: number }[], forat: number, green: { lat: number; lng: number } | null | undefined, ara: number): { id: string; metres: number }[] {
  if (!green) return [];
  const l = ps.filter((p) => p.lat !== null && p.lng !== null && p.f === forat && ara - p.t < 90_000 && (p.p ?? 99) <= 25).map((p) => ({ id: p.id, metres: distancia({ lat: p.lat!, lng: p.lng! }, green) })).filter((x) => x.metres < 900).sort((a, b) => b.metres - a.metres);
  // Amb diferències més petites que l'error del GPS no es pot dir qui va primer
  return l.length > 1 && l[0]!.metres - l[1]!.metres > 12 ? l : [];
}
/** La targeta s'ha llegit de la base de dades i, abans de poder-la mostrar, hi ha arribat alguna cosa (`bd`). S'ajunta amb el que s'hagi tocat des de llavors. */
export function posaAlDia(ara: Ronda, llegida: Ronda, bd: Ronda): Ronda {
  if (ara === llegida) return bd; const clau = (x: { jugadorId: string; numero: number }) => `${x.jugadorId}#${x.numero}`, L = new Map(llegida.resultatsPerForat.map((x) => [clau(x), x])), tocats = new Map(ara.resultatsPerForat.filter((x) => L.get(clau(x)) !== x).map((x) => [clau(x), x])), ids = new Set(llegida.cops.map((c) => c.id));
  return { ...ara, jugadors: bd.jugadors, directe: bd.directe, resultatsPerForat: [...bd.resultatsPerForat.filter((x) => !tocats.has(clau(x))), ...tocats.values()], cops: [...bd.cops, ...ara.cops.filter((c) => !ids.has(c.id) && !bd.cops.some((x) => x.id === c.id))] };
}
