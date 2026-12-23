import type { Camp } from '../tipus';

/** D'on ve cada apartat d'una fitxa. `club`: publicat pel club. `federacio`: federacions i directori oficial. `altra`: una altra font. `estimat`: preu orientatiu. `no`: no disponible. */
export type Origen = 'club' | 'federacio' | 'altra' | 'estimat' | 'no';
export type Apartat = { id: 'targeta' | 'valoracio' | 'posicions' | 'preus' | 'horaris' | 'requisits' | 'serveis' | 'contacte'; origen: Origen; verificat: string | null };
const NO: { origen: Origen; verificat: null } = { origen: 'no', verificat: null };
const arrel = (u: string | null | undefined) => { try { return u ? new URL(u).hostname.split('.').slice(-2).join('.') : ''; } catch { return ''; } };
const FEDERACIONS = ['rfegolf.es', 'catgolf.com', 'pitch.cat'];
export function fiabilitat(c: Camp): Apartat[] {
  const web = arrel(c.web), de = (font: string | undefined | null): Origen => { const h = arrel(font); return !h ? 'altra' : h === web ? 'club' : FEDERACIONS.includes(h) ? 'federacio' : 'altra'; };
  const p = (x: { font: string; verificat: string } | null | undefined) => (x ? { origen: de(x.font), verificat: x.verificat } : NO), r = c.recorreguts[0], gf = c.preus.find((x) => x.categoria === 'greenfee'), pos = c.recorreguts.find((x) => x.forats.some((f) => f.posicions?.centre));
  return [
    { id: 'targeta', ...p(r) }, { id: 'valoracio', ...p(r?.tees.some((t) => t.courseRating !== null && t.slope !== null) ? r : null) },
    { id: 'posicions', ...(pos ? { origen: de(pos.fontPosicions), verificat: pos.verificat } : NO) },
    { id: 'preus', ...(gf ? { ...p(gf), ...(gf.orientatiu ? { origen: 'estimat' as const } : {}) } : p(null)) },
    { id: 'horaris', ...p(c.horaris) }, { id: 'requisits', ...p(c.requisits?.[0]) }, { id: 'serveis', ...p(c.serveis.length ? c.procedencia.serveis : null) }, { id: 'contacte', ...p(c.telefon || c.correu || c.web ? c.procedencia.contacte : null) },
  ] as Apartat[];
}
/** Les quatre dades que tothom mira primer. Només les que hi són. */
export function dadesClau(c: Camp): { par: number | null; metres: [number, number] | null; recorreguts: number; desde: number | null } {
  const tees = c.recorreguts.flatMap((r) => (r.forats.length === 18 || c.recorreguts.length === 1 ? r.tees : [])), m = tees.map((t) => t.metres).filter((x): x is number => !!x), gf = c.preus.filter((p) => p.categoria === 'greenfee' && !/j[úu]nior|menor|infantil|soci|corresp/i.test(p.concepte)).map((p) => p.importEur);
  return { par: tees[0]?.par ?? null, metres: m.length ? [Math.min(...m), Math.max(...m)] : null, recorreguts: c.recorreguts.length, desde: gf.length ? Math.min(...gf) : null };
}
