import type { Material, Pal, TipusPal } from '../tipus';

/**
 * Catàleg de material (public/cataleg.json). Cada model porta la pàgina oficial d'on surt i quan es va comprovar.
 * Només hi ha el que la pàgina deia: si no hi surt l'any, els lofts o les vares, el camp no hi és. Com s'actualitza, al README.
 */
export type ModelPal = { marca: string; nom: string; tipus: TipusPal; any?: number; /** Per número de ferro, o la llista de lofts que es venen */ lofts?: Record<string, number> | number[]; /** Vares que ofereix el fabricant */ vares?: string[]; font: string; verificat: string };
export type ModelMaterial = { marca: string; nom: string; categoria: Material['categoria']; font: string; verificat: string };
export type Cataleg = { data: string; marques: Record<'pals' | Material['categoria'], string[]>; pals: ModelPal[]; material: ModelMaterial[] };

let cau: Promise<Cataleg> | null = null;
export const carregaCataleg = (): Promise<Cataleg> => (cau ??= fetch(`${import.meta.env.BASE_URL}cataleg.json`).then((r) => { if (!r.ok) throw new Error('cataleg'); return r.json() as Promise<Cataleg>; }).catch((e) => { cau = null; throw e; }));

const pla = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
/** Totes les paraules han de ser al nom. Primer les que comencen igual, després les marques per ordre. «p790» també troba «P·790». */
export function cerca<X extends { marca: string; nom: string }>(l: X[], text: string): X[] {
  const q = pla(text), ps = q.split(' ').filter(Boolean), junt = q.replace(/ /g, '');
  return l.map((x) => { const t = pla(`${x.marca} ${x.nom}`), n = pla(x.nom), tj = t.replace(/ /g, ''); const be = !q || ps.every((p) => t.split(' ').some((w) => w.startsWith(p))) || (junt.length > 2 && tj.includes(junt)); return { x, be, k: n === q ? 0 : n.startsWith(q) ? 1 : t.startsWith(q) ? 2 : 3 }; }).filter((r) => r.be).sort((a, b) => a.k - b.k || a.x.marca.localeCompare(b.x.marca) || a.x.nom.localeCompare(b.x.nom, undefined, { numeric: true })).map((r) => r.x);
}
/** «Ferro 7» → 7, «Pitching wedge» → PW, «Wedge 52» → 52 */
export function numeroPal(nom: string): string | null {
  const n = pla(nom), w = /\b(pw|pitching)\b/.test(n) ? 'PW' : /\b(gw|aw|uw|gap|approach|utility)\b/.test(n) ? 'GW' : null;
  return w ?? n.match(/\b(\d{1,2})\b/)?.[1] ?? null;
}
/** Loft del catàleg per a aquest pal, si la taula del fabricant el té. */
export function loftDe(m: ModelPal, nomPal: string): number | null { const k = numeroPal(nomPal); return m.lofts && !Array.isArray(m.lofts) && k ? m.lofts[k] ?? null : m.lofts && Array.isArray(m.lofts) && m.lofts.length === 1 ? m.lofts[0]! : null; }
export const troba = (c: Cataleg | null, p: Pick<Pal, 'marca' | 'model' | 'tipus'>): ModelPal | undefined => c?.pals.find((m) => m.tipus === p.tipus && pla(m.marca) === pla(p.marca) && pla(m.nom) === pla(p.model));
/** Marques amb algun model comprovat, amb quants, per dir què cobreix el catàleg. */
export const cobertura = (c: Cataleg) => { const m = new Map<string, number>(); for (const x of [...c.pals, ...c.material]) m.set(x.marca, (m.get(x.marca) ?? 0) + 1); return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([marca, n]) => ({ marca, n })); };
