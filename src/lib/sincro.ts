import type { Bd } from './bd';
import { CLAU, TAULES, type Taula } from './copia';

/**
 * Sincronització entre el telèfon i el núvol. Primer es desa sempre al telèfon; això només compara i intercanvia.
 * Per a cada registre es guarda l'última versió que coneix el núvol (`base`). Si el contingut local és diferent, s'ha de pujar.
 * No cal apuntar els canvis a mesura que passen, i per això no se'n pot perdre cap.
 */
export type Registre = { t: Taula; i: string; d: string; e: boolean; v: number };
export interface Remot {
  /** Registres canviats després de `cursor`, en ordre. */
  baixa(cursor: string | null): Promise<{ registres: Registre[]; cursor: string | null }>;
  /** Puja els registres si el núvol encara té la versió anterior. Torna els que no han entrat. */
  puja(rs: Registre[]): Promise<string[]>;
}
export const clauDe = (r: { t: string; i: string }) => `${r.t}__${r.i}`;
const META = 'meta__cursor';

type Obj = Record<string, unknown>;
const esObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
/** JSON amb les claus ordenades: el mateix contingut dona sempre el mateix text. */
export function canonic(x: unknown): string {
  return JSON.stringify(x, (_k, v) => (esObj(v) ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, v[k]])) : v));
}
const igual = (a: unknown, b: unknown) => (a === undefined || b === undefined ? a === b : canonic(a) === canonic(b));
/** Identitat d'un element dins d'una llista: un cop, un jugador o el resultat d'un jugador en un forat */
const idElement = (x: unknown): string | null => (!esObj(x) ? null : typeof x.id === 'string' ? x.id : typeof x.jugadorId === 'string' ? `${x.jugadorId}#${x.numero}` : null);

/** Barreja a tres bandes. Només quan els dos costats han canviat el mateix guanya el telèfon que ho puja. */
export function barreja(base: unknown, local: unknown, remot: unknown): unknown {
  if (igual(local, remot) || igual(remot, base)) return local;
  if (igual(local, base)) return remot;
  if (esObj(local) && esObj(remot)) {
    const b = esObj(base) ? base : {}, r: Obj = {};
    for (const k of new Set([...Object.keys(remot), ...Object.keys(local)])) { const x = barreja(b[k], local[k], remot[k]); if (x !== undefined) r[k] = x; }
    return r;
  }
  if (Array.isArray(local) && Array.isArray(remot) && [...local, ...remot].every((x) => idElement(x) !== null)) {
    const m = (l: unknown) => new Map((Array.isArray(l) ? l : []).map((x) => [idElement(x), x]));
    const b = m(base), l = m(local), r = m(remot), res: unknown[] = [];
    for (const k of new Set([...r.keys(), ...l.keys()])) {
      // Esborrat en un costat i intacte a l'altre: esborrat. Esborrat i canviat: es conserva
      const x = barreja(b.get(k), l.get(k), r.get(k));
      if (x !== undefined) res.push(x);
    }
    return res;
  }
  return local;
}

/** Sense versió comuna: es conserva tot el que hi ha als dos costats i, on no quadra, mana `a`. */
export function uneix(a: unknown, b: unknown): unknown {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (esObj(a) && esObj(b)) return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, uneix(a[k], b[k])]));
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every((x) => idElement(x) !== null)) {
    const m = new Map(a.map((x) => [idElement(x), x]));
    for (const x of b) { const k = idElement(x); m.set(k, uneix(m.get(k), x)); }
    return [...m.values()];
  }
  return a;
}

export type Resultat = { baixats: number; pujats: number; rondes: string[] };
export async function sincronitza(db: Bd, remot: Remot, opcions: { complet?: boolean } = {}): Promise<Resultat> {
  const res: Resultat = { baixats: 0, pujats: 0, rondes: [] };
  for (let volta = 0; volta < 4; volta++) {
    await baixaTot(db, remot, res, opcions.complet === true && volta === 0);
    const canvis = await pendents(db);
    if (!canvis.length) return res;
    let rebutjats = 0;
    for (const g of grups(canvis)) {
      const no = new Set(await remot.puja(g.map((c) => c.r)));
      rebutjats += no.size;
      const be = g.filter((c) => !no.has(clauDe(c.r)));
      res.pujats += be.length;
      await db.sinc.bulkPut(be.map((c) => ({ clau: clauDe(c.r), v: c.r.v, base: c.r.d })));
    }
    // Si un altre telèfon ha escrit entremig, es torna a baixar i a barrejar
    if (!rebutjats) return res;
  }
  return res;
}

async function baixaTot(db: Bd, remot: Remot, res: Resultat, complet: boolean) {
  let cursor = complet ? null : ((await db.sinc.get(META))?.base ?? null);
  for (;;) {
    const p = await remot.baixa(cursor);
    if (!p.registres.length) return;
    await db.transaction('rw', [...TAULES.map((t) => db.table(t)), db.sinc], async () => {
      for (const r of p.registres) await aplica(db, r, res);
      if (p.cursor) await db.sinc.put({ clau: META, v: 0, base: p.cursor });
    });
    if (p.cursor === null || p.cursor === cursor) return;
    cursor = p.cursor;
  }
}

async function aplica(db: Bd, r: Registre, res: Resultat) {
  if (!TAULES.includes(r.t)) return;
  const clau = clauDe(r), taula = db.table(r.t);
  const sabut = await db.sinc.get(clau);
  if (sabut && sabut.v >= r.v) return;
  const local = await taula.get(r.i);
  const txt = local === undefined ? '' : canonic(local);
  const canviat = sabut ? txt !== sabut.base : local !== undefined;
  const nou = r.e ? undefined : JSON.parse(r.d);
  await db.sinc.put({ clau, v: r.v, base: r.e ? '' : r.d });
  res.baixats++;
  if (!canviat) { if (nou === undefined) await taula.delete(r.i); else await taula.put(nou); }
  // Esborrat al núvol però canviat aquí: es conserva i es tornarà a pujar
  else if (nou === undefined) return;
  // Esborrat aquí però canviat al núvol: torna, perquè esborrar sense haver vist el canvi seria perdre'l
  else if (local === undefined) await taula.put(nou);
  // Sense versió comuna (primera vegada): mana el núvol i s'hi afegeix el que només és aquí
  else await taula.put(sabut?.base ? barreja(JSON.parse(sabut.base), local, nou) : uneix(nou, local));
  if (r.t === 'rondes') res.rondes.push(r.i);
}

type Canvi = { r: Registre };
export async function pendents(db: Bd): Promise<Canvi[]> {
  return db.transaction('r', [...TAULES.map((t) => db.table(t)), db.sinc], async () => {
    const sabuts = new Map((await db.sinc.toArray()).map((s) => [s.clau, s]));
    const o: Canvi[] = [], vistos = new Set<string>();
    for (const t of TAULES) for (const x of await db.table(t).toArray()) {
      const i = String(x[CLAU[t]]), clau = clauDe({ t, i }), d = canonic(x), s = sabuts.get(clau);
      vistos.add(clau);
      if (s?.base !== d) o.push({ r: { t, i, d, e: false, v: (s?.v ?? 0) + 1 } });
    }
    for (const s of sabuts.values()) {
      if (s.clau === META || vistos.has(s.clau) || s.base === '') continue;
      const [t, ...i] = s.clau.split('__');
      o.push({ r: { t: t as Taula, i: i.join('__'), d: '', e: true, v: s.v + 1 } });
    }
    return o;
  });
}
/** Grups petits: cada transacció rellegeix el que escriu. */
function grups(cs: Canvi[]): Canvi[][] {
  const o: Canvi[][] = [];
  let mida = Infinity;
  for (const c of cs) { if (mida + c.r.d.length > 2_000_000 || o.at(-1)!.length >= 40) { o.push([]); mida = 0; } o.at(-1)!.push(c); mida += c.r.d.length; }
  return o;
}

/**
 * Passa les dades del convidat al compte. El que ja hi ha al compte no es toca.
 * Els pals que ja hi són es reconeixen pel nom, i els cops mesurats passen a apuntar-hi.
 */
export async function passaDades(de: Bd, a: Bd): Promise<number> {
  const d = Object.fromEntries(await Promise.all(TAULES.map(async (t) => [t, await de.table(t).toArray()]))) as Record<Taula, any[]>;
  let n = 0;
  await a.transaction('rw', TAULES.map((t) => a.table(t)), async () => {
    const nous = async (t: Taula, files: any[]) => { for (const x of files) if (!(await a.table(t).get(x[CLAU[t]]))) { await a.table(t).put(x); n++; } };
    const seu = await a.perfil.get('jo');
    if (d.perfil[0] && !seu?.configurat) await a.perfil.put(d.perfil[0]);
    const noms = new Map((await a.pals.toArray()).map((p) => [p.nom.trim().toLowerCase(), p.id]));
    const canvi = new Map<string, string>();
    for (const p of d.pals) { const id = noms.get(p.nom.trim().toLowerCase()); if (id) canvi.set(p.id, id); }
    await nous('pals', d.pals.filter((p) => !canvi.has(p.id)));
    await nous('rondes', d.rondes.map((r) => ({ ...r, cops: r.cops.map((c: { palId: string | null }) => ({ ...c, palId: (c.palId && canvi.get(c.palId)) ?? c.palId })) })));
    for (const t of TAULES) if (!['perfil', 'pals', 'rondes'].includes(t)) await nous(t, d[t]);
  });
  return n;
}
/** Hi ha res que valgui la pena passar? El perfil i els pals de sortida no compten. */
export async function teDades(db: Bd): Promise<boolean> {
  if ((await db.perfil.get('jo'))?.configurat) return true;
  return (await db.rondes.count()) + (await db.campsManuals.count()) + (await db.preferits.count()) > 0;
}
