import type { Jugador, ResultatForat, Ronda } from '../tipus';
import { jugat, resultatBuit, troba } from './ronda';

/**
 * Partides en directe: com es reconcilia la targeta del telèfon amb la del grup. Funcions pures, sense Firebase.
 * Cada telèfon escriu sempre primer a la seva base de dades. Per a cada forat es recorda l'últim valor comú (`base`):
 * - si només ha canviat el núvol, s'agafa; si només ha canviat el telèfon, es puja amb la versió següent;
 * - si han canviat tots dos i no coincideixen, no guanya ningú sol: queda com a discrepància i ho decideix una persona.
 */
export type Resultat = { j: string; f: number; c: number | null; a: boolean; p: number | null; /** Qui ho ha escrit */ per: string; v: number; /** Hora en què es va acabar el forat */ q: string | null };
export type JugadorDirecte = { id: string; nom: string; hi: number | null; hj: number; /** Ha marxat de la partida */ fora: boolean; /** Sense telèfon: li apunta un altre */ sense: boolean; ordre: number };
export type Partida = { codi: string; amo: string; estat: 'oberta' | 'acabada'; d: string; creada: number };
/** El que es reparteix a tothom: el camp i les condicions de joc. Cap nota, cap cop i cap posició. */
export type Condicions = Pick<Ronda, 'data' | 'campId' | 'recorregutId' | 'teeId' | 'modalitat' | 'percentatge' | 'competicio' | 'foratsJugats' | 'ambHandicap' | 'temps' | 'copia'> & { comencada?: string };
export type Base = Record<string, Resultat>;
export type Discrepancia = { clau: string; j: string; f: number; meu: { c: number | null; a: boolean }; seu: { c: number | null; a: boolean }; per: string; v: number };

export const clau = (j: string, f: number) => `${j}_${f}`;
const LLETRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Vuit caràcters sense els que es confonen (I, L, O, 0, 1): gairebé un bilió de combinacions. */
export const nouCodi = (atzar: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))) => { let s = ''; while (s.length < 8) for (const b of atzar(16)) if (b < 248 && s.length < 8) s += LLETRES[b % 31]; return s; };
export const llegeixCodi = (t: string): string | null => { const s = t.toUpperCase().replace(/^.*DIRECTE\//, '').replace(/[^A-Z0-9]/g, '').slice(0, 8); return s.length === 8 && [...s].every((c) => LLETRES.includes(c)) ? s : null; };
export const condicions = (r: Ronda): Condicions => ({ data: r.data, campId: r.campId, recorregutId: r.recorregutId, teeId: r.teeId, modalitat: r.modalitat, percentatge: r.percentatge, competicio: r.competicio, foratsJugats: r.foratsJugats, ambHandicap: r.ambHandicap, temps: r.temps, copia: r.copia, comencada: r.comencada });

const net = (x: ResultatForat | undefined) => (jugat(x) ? { c: x.aixecada ? null : x.cops, a: x.aixecada, p: x.putts, q: x.quan ?? null } : { c: null, a: false, p: null, q: null });
const igual = (a: { c: number | null; a: boolean; p: number | null } | undefined, b: { c: number | null; a: boolean; p: number | null } | undefined) => (a?.c ?? null) === (b?.c ?? null) && !!a?.a === !!b?.a && (a?.p ?? null) === (b?.p ?? null);
/** Els putts que falten en un costat no són cap desacord sobre el resultat */
const mateixResultat = (a: { c: number | null; a: boolean }, b: { c: number | null; a: boolean }) => a.c === b.c && a.a === b.a;

export type Reconciliacio = { ronda: Ronda; base: Base; puja: Resultat[]; discrepancies: Discrepancia[]; canvia: boolean };
export function reconcilia(r: Ronda, base: Base, remots: Base, jo: string): Reconciliacio {
  const o: Reconciliacio = { ronda: r, base: { ...base }, puja: [], discrepancies: [], canvia: false }, claus = new Set([...Object.keys(remots), ...r.resultatsPerForat.map((x) => clau(x.jugadorId, x.numero))]), nous = new Map<string, Partial<ResultatForat>>();
  for (const k of claus) {
    const i = k.lastIndexOf('_'), j = k.slice(0, i), f = Number(k.slice(i + 1)); if (!r.jugadors.some((x) => x.id === j) || !r.foratsJugats.includes(f)) continue;
    const hi = troba(r, j, f), l = net(hi), b = base[k], m = remots[k], agafa = () => { nous.set(k, { cops: m!.c, aixecada: m!.a, putts: m!.p, quan: m!.q ?? undefined }); o.base[k] = m!; };
    // Esborrar deixa l'entrada buida. Si l'entrada no hi és, la còpia és vella i mana el que hi ha al grup
    if (!hi && b && m) { agafa(); continue; }
    const localCanviat = !igual(l, b), remotCanviat = !!m && m.v !== (b?.v ?? 0);
    if (!localCanviat) { if (remotCanviat) agafa(); continue; }
    if (!remotCanviat) { o.puja.push({ j, f, ...l, per: jo, v: (m?.v ?? 0) + 1 }); continue; }
    if (igual(l, m)) { o.base[k] = m!; continue; }
    // Han escrit el mateix i només un sap els putts: es completa
    if (mateixResultat(l, m!)) { if (l.p === null) agafa(); else { o.base[k] = m!; if (m!.p === null || m!.p !== l.p) o.puja.push({ j, f, ...l, per: jo, v: m!.v + 1 }); } continue; }
    // El telèfon encara no havia dit res d'aquest forat i l'esborrat no és cap opinió
    if (l.c === null && !l.a && !b) { agafa(); continue; }
    o.discrepancies.push({ clau: k, j, f, meu: { c: l.c, a: l.a }, seu: { c: m!.c, a: m!.a }, per: m!.per, v: m!.v });
  }
  if (nous.size) {
    const l = r.resultatsPerForat.map((x) => { const n = nous.get(clau(x.jugadorId, x.numero)); if (!n) return x; nous.delete(clau(x.jugadorId, x.numero)); return { ...x, ...n }; });
    for (const [k, n] of nous) { const i = k.lastIndexOf('_'); l.push({ ...resultatBuit(k.slice(0, i), Number(k.slice(i + 1))), ...n }); }
    o.ronda = { ...r, resultatsPerForat: l }; o.canvia = true;
  }
  return o;
}
/** Resol una discrepància. Amb el valor del grup, s'agafa; amb el meu, la propera reconciliació el puja amb una versió nova. */
export function resol(r: Ronda, base: Base, remots: Base, k: string, meu: boolean): { ronda: Ronda; base: Base } {
  const m = remots[k]; if (!m) return { ronda: r, base }; const b = { ...base, [k]: m }; if (meu) return { ronda: r, base: b };
  const x = troba(r, m.j, m.f) ?? resultatBuit(m.j, m.f), nou = { ...x, cops: m.c, aixecada: m.a, putts: m.p, quan: m.q ?? undefined };
  return { ronda: { ...r, resultatsPerForat: [...r.resultatsPerForat.filter((y) => y !== x), nou] }, base: b };
}

/** Jugadors del grup a la targeta. Qui ha marxat hi continua sortint si ja tenia algun forat apuntat. */
export function ambJugadors(r: Ronda, l: JugadorDirecte[], jo: string): Ronda {
  const js: Jugador[] = [...l].sort((a, b) => a.ordre - b.ordre || a.id.localeCompare(b.id)).filter((x) => x.id === jo || !x.fora || r.resultatsPerForat.some((q) => q.jugadorId === x.id && jugat(q))).map((x) => ({ id: x.id, nom: x.nom, hi: x.hi, handicapJoc: x.hj, jo: x.id === jo }));
  if (!js.some((j) => j.jo)) return r;
  return JSON.stringify(js) === JSON.stringify(r.jugadors) ? r : { ...r, jugadors: js };
}
/** La targeta pròpia passa a fer servir l'identificador del grup. */
export const reanomena = (r: Ronda, de: string, a: string): Ronda => (de === a ? r : { ...r, jugadors: r.jugadors.map((j) => (j.id === de ? { ...j, id: a } : j)), resultatsPerForat: r.resultatsPerForat.map((x) => (x.jugadorId === de ? { ...x, jugadorId: a } : x)) });

/** Ronda local d'algú que s'uneix, o de qui només mira (`jo` buit). */
export function rondaDeGrup(id: string, c: Condicions, l: JugadorDirecte[], remots: Base, jo: string, hc: number | null = null): Ronda {
  const m = l.find((x) => x.id === jo), base = { id, ...c, percentatge: c.percentatge, handicapJoc: m?.hj ?? 0, handicapCamp: hc, hiUsat: m?.hi ?? null, jugadors: [...l].sort((a, b) => a.ordre - b.ordre).filter((x) => x.id === jo || !x.fora || Object.values(remots).some((q) => q.j === x.id && q.c !== null)).map((x) => ({ id: x.id, nom: x.nom, hi: x.hi, handicapJoc: x.hj, jo: x.id === jo })), resultatsPerForat: [], cops: [], notes: '', estat: 'en_curs' as const, foratActual: c.foratsJugats[0]!, acabada: null } as Ronda;
  return reconcilia(base, {}, remots, jo).ronda;
}
/** Un cop tal com es reparteix al grup: on va començar, on va acabar i amb quin pal. */
export type CopDirecte = { f: number; i: [number, number]; e: [number, number]; m: number; p: string | null; q: string };

export type Posicio = { id: string; lat: number | null; lng: number | null; p: number | null; f: number; t: number };
export const CADUCA_PRESENCIA = 150_000;
export type Presencia = 'connectat' | 'desconnectat' | 'mai';
export const presencia = (p: Posicio | undefined, ara: number): Presencia => (!p ? 'mai' : ara - p.t < CADUCA_PRESENCIA ? 'connectat' : 'desconnectat');
/** Cal enviar la posició? Cada 30 s si s'ha mogut 12 m o ha canviat de forat; si no, un batec cada minut per saber qui hi és. Una volta de quatre queda lluny del límit gratuït. */
export function calEnviar(ultima: Posicio | null, nova: Posicio, metres: (a: Posicio, b: Posicio) => number): boolean {
  if (!ultima) return true; const dt = nova.t - ultima.t; if (dt >= 60_000) return true; if (nova.f !== ultima.f && dt >= 5000) return true;
  return dt >= 30_000 && nova.lat !== null && (ultima.lat === null || metres(ultima, nova) >= 12);
}
