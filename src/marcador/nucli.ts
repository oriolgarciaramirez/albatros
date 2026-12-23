/**
 * Marcador de camps: posicions de tee i green sobre l'ortofoto, i exportació al format de dades/camps. Funcions pures.
 * Es treballa amb forats físics: en un camp de 9 forats a doble volta, l'1 i el 10 són el mateix i s'escriuen tots dos.
 */
import type { Camp, Forat, Posicions, Punt, Recorregut } from '../tipus';
import { distancia } from '../lib/geo';

export const FONT_ICGC = 'https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts';
export type Clau = 'tee' | 'centre' | 'entrada' | 'fons';
export const CLAUS: Clau[] = ['tee', 'centre', 'entrada', 'fons'];
/** Només el que s'ha tocat. null vol dir esborrat a propòsit */
export type Marques = Record<string, Record<string, Partial<Record<Clau, Punt | null>>>>;
export const fisics = (r: Recorregut): Forat[] => (r.dobleVolta && r.forats.length === 18 ? r.forats.slice(0, 9) : r.forats);
const BUIDES: Posicions = { tee: null, entrada: null, centre: null, fons: null, obstacles: [] };
export function posicionsDe(r: Recorregut, m: Marques, numero: number): Posicions { return { ...BUIDES, ...r.forats.find((f) => f.numero === numero)?.posicions, ...m[r.id]?.[numero] }; }
export type EstatForat = 'complet' | 'a_mitges' | 'pendent';
export const estatForat = (p: Posicions): EstatForat => (p.tee && p.centre ? 'complet' : p.tee || p.centre ? 'a_mitges' : 'pendent');
export const recompte = (r: Recorregut, m: Marques) => { const l = fisics(r).map((f) => estatForat(posicionsDe(r, m, f.numero))); return { fets: l.filter((x) => x === 'complet').length, total: l.length }; };
const arrodoneix = (p: Punt): Punt => ({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 });
export function marca(m: Marques, recId: string, numero: number, clau: Clau, p: Punt | null): Marques { return { ...m, [recId]: { ...m[recId], [numero]: { ...m[recId]?.[numero], [clau]: p && arrodoneix(p) } } }; }
/** El que toca marcar ara: primer el tee, després el green, i en acabat el forat següent que falti. */
export function seguent(r: Recorregut, m: Marques, numero: number): { numero: number; clau: Clau } | null {
  const l = fisics(r), i = Math.max(0, l.findIndex((f) => f.numero === numero));
  for (const f of [...l.slice(i), ...l.slice(0, i)]) { const p = posicionsDe(r, m, f.numero); if (!p.tee) return { numero: f.numero, clau: 'tee' }; if (!p.centre) return { numero: f.numero, clau: 'centre' }; } return null;
}

export type Problema = { forat: number; greu: boolean; text: 'falta_tee' | 'falta_green' | 'lluny_camp' | 'massa_curt' | 'massa_llarg' | 'green_gran' | 'girats'; metres?: number; targeta?: number };
/** Metres de la targeta en aquest forat: de la sortida més curta a la més llarga. */
export const metresTargeta = (f: Forat): [number, number] | null => { const l = Object.values(f.metresPerTee); return l.length ? [Math.min(...l), Math.max(...l)] : null; };
export function valida(c: Camp, r: Recorregut, m: Marques): Problema[] {
  return fisics(r).flatMap((f) => {
    const p = posicionsDe(r, m, f.numero), o: Problema[] = [], posa = (text: Problema['text'], greu: boolean, metres?: number, targeta?: number) => o.push({ forat: f.numero, greu, text, metres, targeta });
    if (!p.tee) posa('falta_tee', false); if (!p.centre) posa('falta_green', false);
    for (const x of [p.tee, p.centre]) if (x && distancia(x, c) > 5000) { posa('lluny_camp', true, distancia(x, c)); break; }
    if (p.entrada && p.fons) { if (distancia(p.entrada, p.fons) > 80) posa('green_gran', true, distancia(p.entrada, p.fons)); if (p.tee && distancia(p.tee, p.entrada) > distancia(p.tee, p.fons)) posa('girats', true); }
    // Un forat pot fer revolt: la línia recta pot ser força més curta que la targeta, però no gaire més llarga
    const t = metresTargeta(f); if (p.tee && p.centre && t) { const d = distancia(p.tee, p.centre); if (d > t[1] * 1.12 + 15) posa('massa_llarg', false, d, t[1]); else if (d < t[0] * 0.62) posa('massa_curt', false, d, t[0]); }
    return o;
  });
}
export const tocat = (c: Camp, m: Marques) => c.recorreguts.some((r) => Object.keys(m[r.id] ?? {}).length > 0);

/** El fitxer sencer de dades/camps, amb les marques al seu lloc i la resta intacta. */
export function aplica(c: Camp, m: Marques): Camp {
  const recorreguts = c.recorreguts.map((r) => {
    const mr = m[r.id]; if (!mr || !Object.keys(mr).length) return r; let deAbans = false;
    const forats = r.forats.map((f) => {
      const n = r.dobleVolta && r.forats.length === 18 && f.numero > 9 ? f.numero - 9 : f.numero, x = mr[n];
      if (!x) { deAbans ||= !!f.posicions; return f; } const p: Posicions = { ...BUIDES, ...f.posicions, ...x }; deAbans ||= !!f.posicions && (p.obstacles.length > 0 || CLAUS.some((k) => p[k] && !(k in x)));
      return { ...f, posicions: CLAUS.every((k) => !p[k]) && !p.obstacles.length ? null : { tee: p.tee, entrada: p.entrada, centre: p.centre, fons: p.fons, obstacles: p.obstacles } };
    });
    // Si en queda alguna d'abans, la seva atribució no es pot treure
    return { ...r, forats, fontPosicions: forats.some((f) => f.posicions) ? (deAbans && r.fontPosicions ? r.fontPosicions : FONT_ICGC) : null };
  });
  const fonts = recorreguts.some((r, i) => r !== c.recorreguts[i]) && !c.fonts.includes(FONT_ICGC) ? [...c.fonts, FONT_ICGC].sort() : c.fonts;
  return { ...c, recorreguts, fonts, ...(c.completesa ? { completesa: { ...c.completesa, posicions: recorreguts.some((r) => r.forats.some((f) => f.posicions?.centre)) } } : {}) };
}
/** Mateix format que els fitxers del repositori: un espai de sagnat i salt final. */
export const aText = (c: Camp) => `${JSON.stringify(c, null, 1)}\n`;

export type Desat = { versio: 1; quan: string; marques: Marques };
export function llegeixDesat(t: string | null): Marques { if (!t) return {}; const x = JSON.parse(t) as Desat; if (x?.versio !== 1 || typeof x.marques !== 'object' || !x.marques) throw new Error('format'); return x.marques; }
export const escriuDesat = (marques: Marques): string => JSON.stringify({ versio: 1, quan: new Date().toISOString(), marques } satisfies Desat);
