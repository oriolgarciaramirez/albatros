import type { Forat, Jugador, Recorregut, ResultatForat, Ronda, Tee } from '../tipus';
import { arrodoneix, copsRebuts, diferencial, handicapDeCamp, indexosRelatius, puntsStableford, resultatAjustat } from './handicap';
import { tr } from './i18n';
import { nomPal } from './pals';

export const parForat = (f: Forat, tee: Tee) => tee.parPerForat?.[f.numero - 1] ?? f.par;
export const indexForat = (f: Forat, tee: Tee) => tee.handicapPerForat?.[f.numero - 1] ?? f.handicap;

/** Hàndicaps de forat: tots buits, o de l'1 a n sense repetir. Torna null si estan bé. */
export function errorHandicaps(h: (number | null)[]): string | null {
  const plens = h.filter((x) => x !== null).length;
  if (!plens) return null;
  if (plens === h.length && new Set(h).size === h.length && h.every((x) => x! >= 1 && x! <= h.length)) return null;
  return tr`Els hàndicaps dels forats han d'anar de l'1 al ${h.length} sense repetir-se. També els pots deixar tots buits.`;
}
/**
 * Un recorregut de 9 forats jugat dues vegades. El forat amb hàndicap h passa a 2h − 1 a la primera volta i 2h a la segona,
 * que és com es numeren les targetes de 18 dels camps de 9 (senars i parells). No té valoració de 18.
 */
export function doblaRecorregut(r: Recorregut): Recorregut {
  if (r.forats.length !== 9) return r;
  const volta = (k: 0 | 1) => r.forats.map((f) => ({ ...f, numero: f.numero + 9 * k, handicap: f.handicap === null ? null : f.handicap * 2 - 1 + k }));
  return { ...r, dobleVolta: true, forats: [...volta(0), ...volta(1)], tees: r.tees.map((t) => ({ ...t, courseRating: null, slope: null, par: t.par * 2, metres: t.metres === null ? null : t.metres * 2 })) };
}

export type ForatJugat = { forat: Forat; numero: number; par: number; index: number | null; metres: number | null };

export function foratsDeRonda(r: Ronda): ForatJugat[] {
  const { recorregut, tee } = r.copia;
  const fs = r.foratsJugats.map((n) => recorregut.forats.find((f) => f.numero === n)!).filter(Boolean);
  const rel = indexosRelatius(fs.map((f) => indexForat(f, tee)));
  return fs.map((forat, i) => ({
    forat,
    numero: forat.numero,
    par: parForat(forat, tee),
    index: rel[i] ?? null,
    metres: forat.metresPerTee[tee.id] ?? null,
  }));
}

export const RONDA_DIRECTE_MS = 36 * 36e5;
export const resultatBuit = (jugadorId: string, numero: number): ResultatForat => ({
  jugadorId, numero, cops: null, aixecada: false, putts: null, carrer: null, girManual: null, bunker: null, penalitats: null, palSortida: null,
});
export const troba = (r: Ronda, jugadorId: string, numero: number) =>
  r.resultatsPerForat.find((x) => x.jugadorId === jugadorId && x.numero === numero);
export const jugat = (x: ResultatForat | undefined): x is ResultatForat => !!x && (x.cops !== null || x.aixecada);

export function ambResultat(r: Ronda, jugadorId: string, numero: number, canvi: Partial<ResultatForat>): Ronda {
  const actual = troba(r, jugadorId, numero) ?? resultatBuit(jugadorId, numero);
  const nou: ResultatForat = { ...actual, ...canvi };
  // L'hora és la del primer resultat: corregir-lo després no canvia quan es va jugar
  const fet: boolean = jugat(nou);
  if (!fet) delete nou.quan; else nou.quan ??= new Date().toISOString();
  // Mai més putts que cops
  if (nou.cops !== null && nou.putts !== null && nou.putts > nou.cops) nou.putts = nou.cops;
  return { ...r, resultatsPerForat: [...r.resultatsPerForat.filter((x) => x !== actual), nou] };
}

/** Green en regulació: arribar al green amb dos cops menys que el par. null si falten els putts. */
export function gir(x: ResultatForat | undefined, par: number): boolean | null {
  if (!x) return null;
  if (x.girManual !== null) return x.girManual;
  if (x.cops === null || x.putts === null) return null;
  return x.cops - x.putts <= par - 2;
}

export type Total = { jugats: number; cops: number; par: number; respecte: number; punts: number; aixecades: number; complet: boolean; net: number | null };
export function totals(r: Ronda, j: Jugador): Total {
  const t: Total = { jugats: 0, cops: 0, par: 0, respecte: 0, punts: 0, aixecades: 0, complet: true, net: null };
  const fs = foratsDeRonda(r);
  for (const f of fs) {
    const x = troba(r, j.id, f.numero);
    if (!jugat(x)) { t.complet = false; continue; }
    t.jugats++;
    t.punts += puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(j.handicapJoc, f.index, fs.length)) ?? 0;
    if (x.aixecada) { t.aixecades++; continue; }
    t.cops += x.cops!;
    t.par += f.par;
  }
  t.respecte = t.cops - t.par;
  if (t.complet && t.aixecades === 0) t.net = t.cops - j.handicapJoc;
  return t;
}

export type Motiu = 'no_acabada' | 'pitch_and_putt' | 'nou_forats' | 'sense_valoracio' | 'incompleta' | 'sense_index';
export type CalculDiferencial = { valor: number; ajustat: number } | { motiu: Motiu };
export const textMotiu = (m: Motiu): string => ({
  no_acabada: tr`La ronda encara no s'ha acabat.`,
  pitch_and_putt: tr`Les rondes de pitch and putt no compten per a l'estimació.`,
  nou_forats: tr`Per comptar 9 forats cal la fórmula del resultat esperat del WHS, i no és pública. L'hàndicap de la federació sí que les compta.`,
  sense_valoracio: tr`Aquest tee no té course rating o slope publicats, i sense aquestes dades no es pot calcular.`,
  incompleta: tr`Falten resultats en algun forat.`,
  sense_index: tr`Falta l'hàndicap d'algun forat per aplicar el doble bogey net.`,
})[m];
/** Diferencial del jugador principal, o el motiu pel qual no es pot calcular. */
export function diferencialRonda(r: Ronda): CalculDiferencial {
  if (r.estat !== 'acabada') return { motiu: 'no_acabada' };
  if (r.copia.tipus !== 'golf') return { motiu: 'pitch_and_putt' };
  if (r.foratsJugats.length !== 18) return { motiu: 'nou_forats' };
  const { courseRating, slope } = r.copia.tee;
  if (courseRating === null || slope === null) return { motiu: 'sense_valoracio' };
  const jo = r.jugadors.find((j) => j.jo)!;
  const forats = foratsDeRonda(r).map((f) => {
    const x = troba(r, jo.id, f.numero);
    return { par: f.par, index: f.index, cops: x?.cops ?? null, aixecada: x?.aixecada ?? false };
  });
  if (forats.some((f) => f.cops === null && !f.aixecada)) return { motiu: 'incompleta' };
  const ajustat = resultatAjustat(forats, r.handicapCamp);
  if (ajustat === null) return { motiu: 'sense_index' };
  return { ajustat, valor: diferencial(ajustat, courseRating, slope)! };
}

/**
 * Hàndicap de joc proposat per a la ronda. En 9 forats és la meitat del de 18:
 * les valoracions oficials de 9 forats no són a les fonts consultades (vegeu DECISIONS.md).
 */
export function handicapJocProposat(handicapCamp18: number | null, percentatge: number, nForats: number): number | null {
  if (handicapCamp18 === null) return null;
  return arrodoneix((nForats === 9 ? handicapCamp18 / 2 : handicapCamp18) * (percentatge / 100));
}
/** Cops que rep un jugador en aquest tee. Sense valoració del tee, es fa servir l'índex tal com és. */
export const copsDeJoc = (hi: number | null, tee: Tee, pct: number, nForats: number): number => handicapJocProposat(handicapDeCamp(hi, tee.slope, tee.courseRating, tee.par), pct, nForats) ?? (hi === null ? 0 : arrodoneix(nForats === 9 ? hi / 2 : hi));

export const NOM_RESULTAT = (d: number, cops: number): string => {
  if (cops === 1) return tr`Forat en un`;
  if (d <= -3) return tr`Albatros`;
  return ({ [-2]: tr`Eagle`, [-1]: tr`Birdie`, 0: tr`Par`, 1: tr`Bogey`, 2: tr`Doble bogey`, 3: tr`Triple bogey` } as Record<number, string>)[d] ?? `+${d}`;
};

export const csvRonda = (r: Ronda): string => {
  const esc = (s: string | number | null) => { const t = s === null ? '' : String(s); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const cap = [tr`Jugador`, tr`Forat`, tr`Par`, tr`Hàndicap`, tr`Metres`, tr`Cops`, tr`Bola aixecada`, tr`Punts`, tr`Putts`, tr`Carrer`, tr`GIR`, tr`Búnquer`, tr`Penalitats`, tr`Pal de sortida`];
  const fs = foratsDeRonda(r);
  const L = [cap.join(';')];
  const siNo = (b: boolean | null) => (b === null ? '' : b ? tr`sí` : tr`no`);
  for (const j of r.jugadors) for (const f of fs) {
    const x = troba(r, j.id, f.numero);
    L.push([j.nom, f.numero, f.par, indexForat(f.forat, r.copia.tee), f.metres, x?.cops ?? null, siNo(x?.aixecada ?? false),
      jugat(x) ? puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(j.handicapJoc, f.index, fs.length)) : null,
      x?.putts ?? null, x?.carrer ? ({ esquerra: tr`esquerra`, centre: tr`centre`, dreta: tr`dreta` })[x.carrer] : null, siNo(gir(x, f.par)), siNo(x?.bunker ?? null), x?.penalitats ?? null, x?.palSortida ? nomPal({ nom: x.palSortida }) : null].map(esc).join(';'));
  }
  // BOM perquè Excel i Numbers llegeixin bé els accents
  return '\uFEFF' + L.join('\r\n') + '\r\n';
};
