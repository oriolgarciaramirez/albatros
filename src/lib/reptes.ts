import type { Pal, Practica, Repte, Ronda, Unitat } from '../tipus';
import { dist } from './format';
import { tr } from './i18n';
import { historial, jocs } from './jocs';
import { records } from './records';

export type Desafiament = Pick<Repte, 'tipus' | 'joc' | 'de' | 'marca'>;
const LIMITS: Record<Repte['tipus'], [number, number]> = { drive: [50, 400], stableford: [1, 80], putts: [15, 70], joc: [0, 60] };
export const mesEsMillor = (d: Pick<Repte, 'tipus' | 'joc'>) => (d.tipus === 'joc' ? jocs().find((j) => j.id === d.joc)?.millor === 'alt' : d.tipus !== 'putts');

const b64 = (s: string) => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
/** El repte sencer va dins de l'enllaç: ni servidor ni cap dada més enllà del nom i la marca. */
export const codiRepte = (d: Desafiament): string => b64(JSON.stringify([1, d.tipus, d.joc ?? '', d.de.trim().slice(0, 24), Math.round(d.marca * 10) / 10]));
export const enllacRepte = (d: Desafiament): string => `${location.origin}${import.meta.env.BASE_URL}#/repte?d=${codiRepte(d)}`;
/** Accepta l'enllaç, el missatge sencer o només el codi. Qualsevol cosa que no quadri es rebutja. */
export function llegeixRepte(text: string): Desafiament | null {
  const m = text.match(/[?&]d=([\w-]+)/) ?? text.trim().match(/^([\w-]{16,200})$/);
  if (!m) return null;
  try {
    const x: unknown = JSON.parse(deB64(m[1]!)); if (!Array.isArray(x) || x[0] !== 1) return null;
    const [, tipus, joc, de, marca] = x as [number, Repte['tipus'], string, string, number], lim = Object.hasOwn(LIMITS, tipus) ? LIMITS[tipus] : null;
    if (!lim || typeof de !== 'string' || typeof marca !== 'number' || !(marca >= lim[0] && marca <= lim[1])) return null;
    if (tipus === 'joc' && !jocs().some((j) => j.id === joc)) return null;
    // eslint-disable-next-line no-control-regex
    return { tipus, ...(tipus === 'joc' ? { joc } : {}), de: de.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 24) || tr`Un amic`, marca };
  } catch { return null; }
}
export const idRepte = (d: Desafiament, rebut: boolean) => `${rebut ? 'r' : 'e'}-${codiRepte(d)}`;
export const textMarca = (d: Pick<Repte, 'tipus'>, m: number, u: Unitat): string => (d.tipus === 'drive' ? dist(m, u) : d.tipus === 'putts' ? tr`${m} putts` : tr`${m} punts`);
export function nomRepte(d: Pick<Repte, 'tipus' | 'joc'>): string { return d.tipus === 'joc' ? jocs().find((j) => j.id === d.joc)?.nom ?? '' : { drive: tr`Drive més llarg`, stableford: tr`Punts Stableford en 18 forats de golf`, putts: tr`Menys putts en 18 forats de golf` }[d.tipus]; }
export const marcaJoc = (d: Pick<Repte, 'tipus' | 'joc'>, m: number, u: Unitat): string => (d.tipus === 'joc' && d.joc === 'par18' ? tr`${m} cops` : textMarca(d, m, u));

/** La meva millor marca des d'una data. Surt de les rondes i els jocs apuntats: no s'escriu a mà. */
export function lamevaMarca(d: Pick<Repte, 'tipus' | 'joc'>, rs: Ronda[], pals: Pal[], ps: Practica[], des = ''): number | null {
  if (d.tipus === 'joc') { const j = jocs().find((x) => x.id === d.joc); return j ? historial(j, ps.filter((p) => p.quan >= des)).millor : null; }
  const l = records(rs.filter((r) => (r.acabada ?? r.data) >= des), pals, d.tipus === 'drive' ? undefined : 'golf'), x = l.find((q) => q.id === ({ drive: 'drive', stableford: 'punts', putts: 'putts' } as const)[d.tipus as 'drive']);
  return x ? Math.abs(d.tipus === 'drive' ? Math.round(x.n) : x.n) : null;
}
export const superat = (d: Desafiament, m: number | null): boolean => m !== null && (mesEsMillor(d) ? m > d.marca : m < d.marca);
