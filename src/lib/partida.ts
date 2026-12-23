import type { Jugador, Ronda } from '../tipus';
import { copsRebuts } from './handicap';
import { tr } from './i18n';
import { foratsDeRonda, gir, jugat, totals, troba } from './ronda';
import { resum } from './estadistiques';

/** Cops de cada jugador en un forat per a match play i skins: el de menys hàndicap juga a zero i la resta rep la diferència. */
function nets(r: Ronda, js: Jugador[]) {
  const fs = foratsDeRonda(r), net = r.ambHandicap !== false, min = Math.min(...js.map((j) => j.handicapJoc));
  return fs.map((f) => ({ f, cops: js.map((j) => { const x = troba(r, j.id, f.numero); if (!jugat(x)) return null; return x.aixecada ? Infinity : x.cops! - (net ? copsRebuts(j.handicapJoc - min, f.index, fs.length) : 0); }) }));
}
/** Amb hàndicaps diferents i sense saber l'ordre dels forats, no es poden repartir els cops. */
export const faltaRepartir = (r: Ronda) => r.ambHandicap !== false && new Set(r.jugadors.map((j) => j.handicapJoc)).size > 1 && foratsDeRonda(r).some((f) => f.index === null);

export type Match = { amunt: number; jugats: number; queden: number; tancat: { amunt: number; queden: number } | null; forats: ('a' | 'b' | 'e' | null)[] };
/** Match play d'`a` contra `b`. `amunt` és positiu si va guanyant `a`. */
export function matchPlay(r: Ronda, a: Jugador, b: Jugador): Match {
  const o: Match = { amunt: 0, jugats: 0, queden: 0, tancat: null, forats: [] };
  const n = nets(r, [a, b]);
  o.queden = n.length;
  for (const { cops: [x, y] } of n) {
    if (x == null || y == null) { o.forats.push(null); continue; }
    const g = x === y ? 'e' : x < y ? 'a' : 'b';
    o.forats.push(g); o.jugats++; o.queden--;
    if (o.tancat) continue;
    o.amunt += g === 'a' ? 1 : g === 'b' ? -1 : 0;
    if (Math.abs(o.amunt) > o.queden) o.tancat = { amunt: o.amunt, queden: o.queden };
  }
  return o;
}
export function textMatch(m: Match, nomA: string, nomB: string): string {
  if (!m.jugats) return tr`Sense començar`;
  const n = m.amunt > 0 ? nomA : nomB, k = Math.abs(m.amunt);
  if (m.tancat) return m.tancat.queden ? tr`${n} guanya ${k} i ${m.tancat.queden}` : tr`${n} guanya per ${k}`;
  if (!m.queden) return tr`Empat`;
  if (!k) return tr`Igualats. Queden ${m.queden}`;
  return k === m.queden ? tr`${n} ${k} amunt, dormie` : tr`${n} ${k} amunt. Queden ${m.queden}`;
}

export type Skins = { guanyats: Record<string, number>; forats: { numero: number; guanyador: string | null; valor: number }[]; acumulats: number };
/** Cada forat val un skin. Si el millor resultat es repeteix, s'acumula al forat següent. */
export function skins(r: Ronda): Skins {
  const o: Skins = { guanyats: Object.fromEntries(r.jugadors.map((j) => [j.id, 0])), forats: [], acumulats: 0 };
  for (const { f, cops } of nets(r, r.jugadors)) {
    if (cops.some((c) => c === null)) break;
    const min = Math.min(...(cops as number[])), qui = cops.flatMap((c, i) => (c === min ? [r.jugadors[i]!.id] : []));
    const valor = o.acumulats + 1;
    if (qui.length === 1 && min !== Infinity) { o.guanyats[qui[0]!]! += valor; o.acumulats = 0; o.forats.push({ numero: f.numero, guanyador: qui[0]!, valor }); }
    else { o.acumulats = valor; o.forats.push({ numero: f.numero, guanyador: null, valor }); }
  }
  return o;
}

export const nomModalitat = (m: Ronda['modalitat']): string => ({ stroke: tr`Stroke play`, stableford: tr`Stableford`, match: tr`Match play`, skins: tr`Skins` })[m];
/** Una línia amb com va la partida segons la modalitat. */
export function textPartida(r: Ronda): string | null {
  // Qui només mira la partida no hi juga: s'explica des del primer jugador
  const jo = r.jugadors.find((j) => j.jo) ?? r.jugadors[0]!, altres = r.jugadors.filter((j) => j !== jo);
  if (r.modalitat === 'match' && altres.length) return altres.map((b) => textMatch(matchPlay(r, jo, b), jo.nom, b.nom)).join(' · ');
  if (r.modalitat === 'skins' && altres.length) { const s = skins(r); return r.jugadors.map((j) => `${j.nom} ${s.guanyats[j.id]}`).join(' · ') + (s.acumulats ? ` · ${tr`${s.acumulats} acumulats`}` : ''); }
  return null;
}

// ---------- Historial

const meu = (r: Ronda) => r.jugadors.find((j) => j.jo)!;
export type HistorialForat = { vegades: number; mitjana: number | null; millor: number | null; ultims: { data: string; cops: number | null; par: number }[]; putts: number | null; sobrePar: number | null };
/** El que has fet abans en un forat. En camps de 9 forats, el 3 i el 12 són el mateix. */
export function historialForat(rs: Ronda[], campId: string, recorregutId: string, numero: number, tret?: string): HistorialForat {
  const l = rs.filter((r) => r.id !== tret && r.campId === campId && r.recorregutId === recorregutId).sort((a, b) => b.data.localeCompare(a.data)).flatMap((r) => {
    const ns = r.copia.recorregut.dobleVolta ? [numero, numero > 9 ? numero - 9 : numero + 9] : [numero];
    return foratsDeRonda(r).filter((f) => ns.includes(f.numero)).flatMap((f) => { const x = troba(r, meu(r).id, f.numero); return jugat(x) ? [{ data: r.data, cops: x.cops, par: f.par, putts: x.putts }] : []; });
  });
  const c = l.filter((x) => x.cops !== null), p = l.filter((x) => x.putts !== null);
  const m = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  return { vegades: l.length, mitjana: m(c.map((x) => x.cops!)), millor: c.length ? Math.min(...c.map((x) => x.cops!)) : null, ultims: l.slice(0, 5), putts: m(p.map((x) => x.putts!)), sobrePar: m(c.map((x) => x.cops! - x.par)) };
}

export type ForatDificil = { recorregutId: string; numero: number; par: number; sobrePar: number; vegades: number };
export type HistorialCamp = { rondes: Ronda[]; millor: { r: Ronda; respecte: number } | null; mitjana: number | null; comptades: number; pitjors: ForatDificil[] };
/** Millor i mitjana només amb rondes de 18 forats completes: una de 9 o a mitges no s'hi pot comparar. */
export function historialCamp(rs: Ronda[], campId: string): HistorialCamp {
  const l = rs.filter((r) => r.campId === campId && r.estat === 'acabada').sort((a, b) => b.data.localeCompare(a.data));
  const c = l.filter((r) => r.foratsJugats.length === 18).map((r) => ({ r, t: totals(r, meu(r)) })).filter((x) => x.t.complet && !x.t.aixecades);
  const m = new Map<string, ForatDificil & { suma: number }>();
  for (const r of l) for (const f of foratsDeRonda(r)) {
    const x = troba(r, meu(r).id, f.numero);
    if (!jugat(x)) continue;
    const n = r.copia.recorregut.dobleVolta && f.numero > 9 ? f.numero - 9 : f.numero, k = `${r.recorregutId}:${n}`;
    const o = m.get(k) ?? { recorregutId: r.recorregutId, numero: n, par: f.par, sobrePar: 0, vegades: 0, suma: 0 };
    o.vegades++; o.suma += x.cops === null ? 2 : x.cops - f.par; o.sobrePar = o.suma / o.vegades; m.set(k, o);
  }
  const min = c.reduce<HistorialCamp['millor']>((a, x) => (!a || x.t.respecte < a.respecte ? { r: x.r, respecte: x.t.respecte } : a), null);
  return { rondes: l, millor: min, mitjana: c.length ? c.reduce((s, x) => s + x.t.respecte, 0) / c.length : null, comptades: c.length,
    pitjors: [...m.values()].filter((x) => x.vegades >= 2 && x.sobrePar > 0).sort((a, b) => b.sobrePar - a.sobrePar).slice(0, 5).map(({ suma: _s, ...x }) => x) };
}

// ---------- On perdo cops

export type Area = 'arribar' | 'curt' | 'putts' | 'penalitats';
export type Perdua = { area: Area; cops: number };
export type Analisi = { forats: number; total: number; perdues: Perdua[]; carrer: { fallat: number; encertat: number; mostra: number } | null };
export const MIN_FORATS_ANALISI = 18;
/**
 * Reparteix exactament els cops sobre el par de cada forat amb putts apuntats:
 *   cops − par = penalitats + (putts − 2) + cops de més per arribar al green
 * i d'aquests últims, el primer és d'arribar-hi tard i la resta són de joc curt.
 */
export function onPerdoCops(rs: Ronda[]): Analisi {
  const s = { arribar: 0, curt: 0, putts: 0, penalitats: 0 }; let n = 0;
  const car = { f: 0, nf: 0, e: 0, ne: 0 };
  for (const r of rs) for (const f of foratsDeRonda(r)) {
    const x = troba(r, meu(r).id, f.numero);
    if (!x || x.cops === null) continue;
    if (f.par > 3 && x.carrer) { const d = x.cops - f.par; if (x.carrer === 'centre') { car.e += d; car.ne++; } else { car.f += d; car.nf++; } }
    if (x.putts === null) continue;
    n++;
    const pen = Math.min(x.penalitats ?? 0, Math.max(0, x.cops - x.putts)), mes = x.cops - x.putts - pen - (f.par - 2);
    s.penalitats += pen; s.putts += x.putts - 2; s.arribar += Math.min(mes, 1); s.curt += Math.max(0, mes - 1);
  }
  const p18 = (v: number) => (n ? (v / n) * 18 : 0);
  const perdues = (Object.keys(s) as Area[]).map((area) => ({ area, cops: p18(s[area]) })).sort((a, b) => b.cops - a.cops);
  return { forats: n, total: perdues.reduce((a, x) => a + x.cops, 0), perdues, carrer: car.nf >= 5 && car.ne >= 5 ? { fallat: car.f / car.nf, encertat: car.e / car.ne, mostra: car.nf + car.ne } : null };
}
export const textArea = (a: Area): { nom: string; que: string; exercici: string } => ({
  arribar: { nom: tr`Arribar al green`, que: tr`Cops de més abans de ser al green`, exercici: tr`Al camp de pràctiques, tira 10 boles amb el pal que més fas servir per entrar a green i apunta quantes cauen en una zona de 20 metres. Repeteix-ho fins a encertar-ne 6.` },
  curt: { nom: tr`Joc curt`, que: tr`Segons i tercers approachs`, exercici: tr`Deixa 10 boles al voltant del green, a distàncies diferents. L'objectiu és que 7 quedin a menys de 2 metres del forat.` },
  putts: { nom: tr`Putts`, que: tr`Putts per sobre de dos per forat`, exercici: tr`Fes 10 putts de 10 metres i compta quants en deixes a menys d'un metre. Després, 10 putts d'un metre seguits: si en falles un, torna a començar.` },
  penalitats: { nom: tr`Penalitats`, que: tr`Aigua, fora de límits i boles perdudes`, exercici: tr`A la propera ronda, tria el pal que no arriba al perill, encara que quedis més lluny. Compara les penalitats amb les d'ara.` },
})[a];

export type Tendencia = { ara: number; abans: number; rondes: number };
/** Últimes cinc rondes contra les cinc anteriors, portades a 18 forats. */
export function tendencia(rs: Ronda[]): Tendencia | null {
  const l = [...rs].sort((a, b) => b.data.localeCompare(a.data)), v = (x: Ronda[]) => resum(x).respecte18.valor;
  const k = Math.min(5, Math.floor(l.length / 2));
  if (k < 2) return null;
  const ara = v(l.slice(0, k)), abans = v(l.slice(k, 2 * k));
  return ara === null || abans === null ? null : { ara, abans, rondes: k };
}
/** Comparació d'una ronda amb les altres del mateix camp i tipus de volta. */
export function comparaRonda(r: Ronda, rs: Ronda[]): { mitjana: number; rondes: number } | null {
  const l = rs.filter((x) => x.id !== r.id && x.estat === 'acabada' && x.campId === r.campId && x.foratsJugats.length === r.foratsJugats.length).map((x) => totals(x, meu(x))).filter((t) => t.complet && !t.aixecades);
  return l.length ? { mitjana: l.reduce((s, t) => s + t.respecte, 0) / l.length, rondes: l.length } : null;
}
export const girs = (r: Ronda) => foratsDeRonda(r).map((f) => gir(troba(r, meu(r).id, f.numero), f.par)).filter((x) => x !== null);
