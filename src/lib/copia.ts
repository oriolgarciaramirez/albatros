import { bd, oblidaPendent } from './bd';
import { tr } from './i18n';
import { sessio } from './sessio';

/** Taules que entren a la còpia. La meteorologia és memòria cau i no s'exporta. */
export const TAULES = ['perfil', 'pals', 'material', 'rondes', 'campsManuals', 'preferits', 'posicions', 'preus', 'targetes', 'jugadors', 'notes', 'practiques', 'reptes'] as const;
/** Apartats afegits després de la primera versió: una còpia antiga no els porta i continua sent bona. */
const NOUS: readonly string[] = ['targetes', 'jugadors', 'notes', 'practiques', 'reptes'];
export type Taula = (typeof TAULES)[number];
export type Copia = { app: 'albatros'; versio: 1; creada: string; dades: Record<Taula, any[]> };

export async function exporta(): Promise<Copia> {
  const dades = {} as Copia['dades'];
  await bd.transaction('r', TAULES.map((t) => bd.table(t)), async () => {
    for (const t of TAULES) dades[t] = await bd.table(t).toArray();
  });
  return { app: 'albatros', versio: 1, creada: new Date().toISOString(), dades };
}

export const CLAU: Record<Taula, string> = { perfil: 'id', pals: 'id', material: 'id', rondes: 'id', campsManuals: 'id', preferits: 'campId', posicions: 'clau', preus: 'id', targetes: 'campId', jugadors: 'id', notes: 'id', practiques: 'id', reptes: 'id' };
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const numONull = (x: unknown) => x === null || num(x);

/** Comprova el fitxer abans de tocar res. Llança un error llegible si no és vàlid. */
export function validaCopia(text: string): Copia {
  let j: unknown;
  try { j = JSON.parse(text); } catch { throw new Error(tr`El fitxer no és un JSON vàlid. Tria la còpia que vas exportar des de Riu's Golf.`); }
  if (!obj(j) || j.app !== 'albatros') throw new Error(tr`Aquest fitxer no és una còpia de Riu's Golf.`);
  if (j.versio !== 1) throw new Error(tr`La còpia és d'una versió més nova. Actualitza l'app i torna-ho a provar.`);
  if (!obj(j.dades)) throw new Error(tr`La còpia no conté dades.`);
  for (const t of TAULES) {
    if (NOUS.includes(t) && j.dades[t] === undefined) j.dades[t] = [];
    const files = j.dades[t];
    if (!Array.isArray(files)) throw new Error(tr`La còpia està incompleta: falta l'apartat «${t}».`);
    const vistes = new Set<string>();
    files.forEach((f, i) => {
      const k = obj(f) ? f[CLAU[t]] : null;
      if (typeof k !== 'string' || !k || vistes.has(k)) throw new Error(tr`La còpia està malmesa a l'apartat «${t}», registre ${i + 1}.`);
      vistes.add(k);
    });
  }
  const d = j.dades as Record<Taula, any[]>;
  const perfil = d.perfil[0];
  if (d.perfil.length !== 1 || perfil.id !== 'jo' || !numONull(perfil.hi) || typeof perfil.nom !== 'string') throw new Error(tr`El perfil de la còpia no és vàlid.`);
  d.rondes.forEach((r, i) => {
    const ok = typeof r.data === 'string' && !Number.isNaN(Date.parse(r.data)) && (r.estat === 'acabada' || r.estat === 'en_curs') && num(r.handicapJoc)
      && Array.isArray(r.jugadors) && r.jugadors.filter((x: any) => obj(x) && x.jo === true).length === 1
      && r.jugadors.every((x: any) => obj(x) && typeof x.id === 'string' && num(x.handicapJoc))
      && Array.isArray(r.foratsJugats) && r.foratsJugats.length > 0 && Array.isArray(r.cops) && r.cops.every((c: any) => obj(c) && num(c.metres))
      && Array.isArray(r.resultatsPerForat) && r.resultatsPerForat.every((x: any) => obj(x) && num(x.numero) && numONull(x.cops))
      && obj(r.copia) && obj(r.copia.recorregut) && Array.isArray((r.copia.recorregut as any).forats) && obj(r.copia.tee)
      && r.foratsJugats.every((n: any) => (r.copia.recorregut as any).forats.some((f: any) => obj(f) && f.numero === n && num(f.par)));
    if (!ok) throw new Error(tr`La ronda ${i + 1} de la còpia està malmesa. No s'ha importat res.`);
  });
  d.campsManuals.forEach((c, i) => {
    if (!(num(c.lat) && num(c.lng) && typeof c.nom === 'string' && Array.isArray(c.recorreguts))) throw new Error(tr`El camp propi ${i + 1} de la còpia està malmès.`);
  });
  d.targetes.forEach((c, i) => {
    if (!(Array.isArray(c.pars) && (c.pars.length === 9 || c.pars.length === 18) && c.pars.every(num) && Array.isArray(c.hcps) && c.hcps.length === c.pars.length && c.hcps.every(numONull))) throw new Error(tr`La targeta pròpia ${i + 1} de la còpia està malmesa.`);
  });
  return j as Copia;
}

/** Substitueix totes les dades en una sola transacció: o entra tot, o no canvia res. */
export async function importa(c: Copia) {
  oblidaPendent();
  await bd.transaction('rw', TAULES.map((t) => bd.table(t)), async () => {
    for (const t of TAULES) { await bd.table(t).clear(); await bd.table(t).bulkAdd(c.dades[t]); }
  });
}
export async function esborraTot() {
  oblidaPendent();
  // Amb compte, es conserva el registre de sincronització: és el que fa que també s'esborrin les del núvol
  const taules = bd.tables.filter((t) => t.name !== 'sinc' || !sessio);
  await bd.transaction('rw', taules, async () => { for (const t of taules) await t.clear(); });
}
