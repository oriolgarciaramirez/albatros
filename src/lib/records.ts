import type { Pal, Ronda, TipusCamp, Unitat } from '../tipus';
import { nomPalDe } from './pals';
import { triaCops } from './cops';
import { dist, respectePar } from './format';
import { copsRebuts, puntsStableford } from './handicap';
import { tr } from './i18n';
import { foratsDeRonda, jugat, NOM_RESULTAT, totals, troba } from './ronda';

export type IdRecord = 'drive' | 'llarg' | 'forat' | 'ronda18' | 'ronda9' | 'punts' | 'putts' | 'birdies' | 'ratxa';
export type RecordPersonal = { id: IdRecord; n: number; rondaId: string; data: string; numero?: number; palId?: string | null; par?: number; cops?: number };

/** Totes les marques d'una ronda. n sempre és «com més alt, millor» o es gira el signe a `baixa`. */
function marques(r: Ronda, driver: Set<string>, llargs: Map<string, number>): RecordPersonal[] {
  const jo = r.jugadors.find((j) => j.jo); if (!jo) return [];
  const fs = foratsDeRonda(r), base = { rondaId: r.id, data: r.data }, l: RecordPersonal[] = [];
  for (const c of r.cops) { const m = llargs.get(c.id); if (m === undefined) continue; const x = { ...base, n: m, numero: c.numeroForat, palId: c.palId }; l.push({ id: 'llarg', ...x }); if (c.palId && driver.has(c.palId)) l.push({ id: 'drive', ...x }); }
  let ratxa = 0, max = 0, birdies = 0, punts = 0, putts = 0, ambPutts = 0;
  for (const f of fs) {
    const q = troba(r, jo.id, f.numero);
    if (!jugat(q)) { ratxa = 0; continue; }
    punts += puntsStableford(q.cops, q.aixecada, f.par, copsRebuts(jo.handicapJoc, f.index, fs.length)) ?? 0;
    if (q.putts !== null) { putts += q.putts; ambPutts++; }
    if (q.cops === null) { ratxa = 0; continue; }
    const d = q.cops - f.par; ratxa = d <= 0 ? ratxa + 1 : 0; max = Math.max(max, ratxa); if (d < 0) birdies++;
    // Un forat en un mana sobre qualsevol altre resultat amb la mateixa diferència
    l.push({ id: 'forat', ...base, n: -d + (q.cops === 1 ? 0.5 : 0), numero: f.numero, par: f.par, cops: q.cops });
  }
  const t = totals(r, jo), sencera = t.jugats === fs.length && !t.aixecades;
  if (sencera && (fs.length === 18 || fs.length === 9)) l.push({ id: fs.length === 18 ? 'ronda18' : 'ronda9', ...base, n: -t.respecte, cops: t.cops });
  if (fs.length === 18 && t.jugats === 18) l.push({ id: 'punts', ...base, n: punts });
  if (fs.length === 18 && ambPutts === 18) l.push({ id: 'putts', ...base, n: -putts });
  if (birdies) l.push({ id: 'birdies', ...base, n: birdies });
  if (max > 1) l.push({ id: 'ratxa', ...base, n: max });
  return l;
}
const ORDRE: IdRecord[] = ['forat', 'drive', 'llarg', 'ronda18', 'ronda9', 'punts', 'putts', 'birdies', 'ratxa'];
/** Millor marca de cada tipus. Amb un empat, val la més antiga. Els cops amb una lectura dolenta no hi entren. */
export function records(rs: Ronda[], pals: Pal[], tipus?: TipusCamp): RecordPersonal[] {
  const l = rs.filter((r) => r.estat === 'acabada' && (!tipus || r.copia.tipus === tipus)).sort((a, b) => a.data.localeCompare(b.data));
  const driver = new Set(pals.filter((p) => p.tipus === 'driver').map((p) => p.id)), tots = l.flatMap((r) => r.cops), llargs = new Map<string, number>();
  // Cada pal es filtra amb els seus propis cops. Els que no tenen pal, junts
  for (const id of new Set(tots.map((c) => c.palId))) for (const x of triaCops(tots.filter((c) => c.palId === id), pals.find((p) => p.id === id))) if (!x.descart) llargs.set(x.cop.id, x.metres);
  const m = new Map<IdRecord, RecordPersonal>();
  for (const r of l) for (const x of marques(r, driver, llargs)) { const a = m.get(x.id); if (!a || x.n > a.n + 1e-9) m.set(x.id, x); }
  // Si el cop més llarg és el drive, no cal dir-ho dues vegades
  if (m.get('drive') && m.get('llarg')?.n === m.get('drive')!.n) m.delete('llarg');
  return ORDRE.flatMap((id) => m.get(id) ?? []);
}
/** Rècords que ha fet aquesta ronda i que milloren una marca d'abans: el primer cop que es juga no és cap rècord. */
export function recordsNous(r: Ronda, rs: Ronda[], pals: Pal[]): RecordPersonal[] {
  const del = rs.filter((x) => x.copia.tipus === r.copia.tipus && x.data <= r.data), abans = new Set(records(del.filter((x) => x.id !== r.id), pals).map((x) => x.id));
  return records(del, pals).filter((x) => x.rondaId === r.id && (abans.has(x.id) || (x.id === 'drive' && abans.has('llarg'))));
}
export const nomRecord = (id: IdRecord): string => ({ forat: tr`Millor forat`, drive: tr`Drive més llarg`, llarg: tr`Cop més llarg`, ronda18: tr`Millor ronda de 18`, ronda9: tr`Millor ronda de 9`, punts: tr`Més punts Stableford`, putts: tr`Menys putts en 18 forats`, birdies: tr`Més birdies en una ronda`, ratxa: tr`Més forats seguits de par o millor` })[id];
export function valorRecord(x: RecordPersonal, u: Unitat): string {
  switch (x.id) {
    case 'drive': case 'llarg': return dist(x.n, u);
    case 'forat': return NOM_RESULTAT(x.cops! - x.par!, x.cops!);
    case 'ronda18': case 'ronda9': return `${x.cops} (${respectePar(-x.n)})`;
    default: return String(Math.abs(x.n));
  }
}
export const detallRecord = (x: RecordPersonal, r: Ronda | undefined, pals: Pal[]): string => [x.id === 'llarg' && x.palId ? nomPalDe(pals, x.palId) : null, x.numero ? tr`forat ${x.numero}` : null, r?.copia.campNom].filter(Boolean).join(' · ');
