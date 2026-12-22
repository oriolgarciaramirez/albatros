import type { Camp, CorreccioPosicions, Posicions, Preu, Recorregut } from '../tipus';

let cau: Camp[] | null = null;
/** Les fitxes viatgen amb l'app i queden a la memòria cau del service worker. */
export async function carregaCamps(): Promise<Camp[]> {
  if (!cau) cau = (await import('./camps-dades')).default;
  return cau;
}

export function aplicaCorreccions(r: Recorregut, cs: CorreccioPosicions[]): Recorregut {
  const m = new Map(cs.filter((c) => c.recorregutId === r.id).map((c) => [c.numero, c.posicions]));
  if (!m.size) return r;
  return { ...r, forats: r.forats.map((f) => (m.has(f.numero) ? { ...f, posicions: { ...(f.posicions ?? BUIDES), ...m.get(f.numero) } } : f)) };
}
export const BUIDES: Posicions = { tee: null, entrada: null, centre: null, fons: null, obstacles: [] };

const REDUIT = /^(federat|sènior|majors|júnior|menors|infantil|twilight|early|all you|dia del|dilluns)|tard|a partir|jugador/i;
/** Green fee general més barat publicat (18 forats si n'hi ha). null si no hi ha cap preu: mai zero. */
export function preuReferencia(c: Camp, propis: { importEur: number }[] = []): number | null {
  if (propis.length) return Math.min(...propis.map((p) => p.importEur));
  const g = c.preus.filter((p) => p.categoria === 'greenfee' && !REDUIT.test(p.concepte));
  const de18 = g.filter((p) => p.forats === 18);
  const l: Preu[] = de18.length ? de18 : g;
  return l.length ? Math.min(...l.map((p) => p.importEur)) : null;
}

export type Ordre = 'distancia' | 'nom' | 'preu';
export type FiltreCamps = { text: string; tipus: 'tots' | 'golf' | 'pitch_and_putt'; forats: 'tots' | '9' | '18' | 'mes'; provincia: string; km: number | null; preu: number | null; preferits: boolean };
export const FILTRE_BUIT: FiltreCamps = { text: '', tipus: 'tots', forats: 'tots', provincia: 'totes', km: null, preu: null, preferits: false };
export type Fila = { camp: Camp; metres: number | null; preu: number | null; preferit: boolean };
const net = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtraCamps(fs: Fila[], f: FiltreCamps, ordre: Ordre): Fila[] {
  const paraules = net(f.text).split(/\s+/).filter(Boolean);
  const r = fs.filter(({ camp: c, metres, preu, preferit }) => {
    const t = net(`${c.nom} ${c.municipi} ${c.provincia}`);
    if (!paraules.every((p) => t.includes(p))) return false;
    if (f.tipus !== 'tots' && c.tipus !== f.tipus) return false;
    if (f.forats === '9' && c.nombreForats !== 9) return false;
    if (f.forats === '18' && c.nombreForats !== 18) return false;
    if (f.forats === 'mes' && !(c.nombreForats !== null && c.nombreForats > 18)) return false;
    if (f.provincia !== 'totes' && c.provincia !== f.provincia) return false;
    if (f.km !== null && (metres === null || metres > f.km * 1000)) return false;
    if (f.preu !== null && (preu === null || preu > f.preu)) return false;
    return !f.preferits || preferit;
  });
  const nom = (a: Fila, b: Fila) => a.camp.nom.localeCompare(b.camp.nom, 'ca');
  const num = (k: 'metres' | 'preu') => (a: Fila, b: Fila) => (a[k] === null ? (b[k] === null ? nom(a, b) : 1) : b[k] === null ? -1 : a[k]! - b[k]! || nom(a, b));
  return r.sort(ordre === 'nom' ? nom : num(ordre === 'preu' ? 'preu' : 'metres'));
}
