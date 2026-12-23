import Dexie, { type EntityTable } from 'dexie';
import type { Camp, CorreccioPosicions, CorreccioPreu, Habitual, Material, Nota, Pal, Perfil, Practica, Repte, Ronda, TargetaPropia, VideoSwing } from '../tipus';
export { nomPal, nomPalDe, nomTipusPal, TIPUS_PAL } from './pals';
import { clauUsuari, nomBd, sessio } from './sessio';
import type { Previsio } from './meteo';
import type { Rastre } from './activitat';
import type { Base } from './directe';
import type { FotoPropia } from './fotos';

/** Última versió de cada registre que coneix el núvol. No surt mai del telèfon. */
export type Sinc = { clau: string; v: number; base: string };
export class Bd extends Dexie {
  perfil!: EntityTable<Perfil, 'id'>;
  pals!: EntityTable<Pal, 'id'>;
  material!: EntityTable<Material, 'id'>;
  rondes!: EntityTable<Ronda, 'id'>;
  campsManuals!: EntityTable<Camp, 'id'>;
  preferits!: EntityTable<{ campId: string }, 'campId'>;
  posicions!: EntityTable<CorreccioPosicions, 'clau'>;
  preus!: EntityTable<CorreccioPreu, 'id'>;
  meteo!: EntityTable<Previsio, 'clau'>;
  targetes!: EntityTable<TargetaPropia, 'campId'>;
  jugadors!: EntityTable<Habitual, 'id'>;
  notes!: EntityTable<Nota, 'id'>;
  sinc!: EntityTable<Sinc, 'clau'>;
  practiques!: EntityTable<Practica, 'id'>;
  reptes!: EntityTable<Repte, 'id'>;
  /** Només en aquest telèfon: no se sincronitza ni entra a la còpia */
  videos!: EntityTable<VideoSwing, 'id'>;
  /** Retrats del golfista. Es refan sols: ni se sincronitzen ni entren a la còpia */
  retrats!: EntityTable<{ clau: string; signatura: string; dades: string }, 'clau'>;

  /** Per on s'ha caminat a cada volta. Només en aquest telèfon */
  rastres!: EntityTable<Rastre, 'rondaId'>;
  /** Últim valor comú de cada partida en directe */
  directes!: EntityTable<{ codi: string; base: Base }, 'codi'>;
  /** Fotos que l'usuari afegeix a la fitxa d'un camp. Només en aquest telèfon */
  fotosCamp!: EntityTable<FotoPropia, 'id'>;

  constructor(nom = nomBd(sessio?.uid ?? null)) {
    super(nom);
    // Per canviar l'esquema: afegeix version(9) amb el seu upgrade i no toquis les anteriors.
    this.version(1).stores({
      perfil: 'id', pals: 'id, ordre', material: 'id, categoria', rondes: 'id, data, estat, campId',
      campsManuals: 'id', preferits: 'campId', posicions: 'clau, recorregutId', preus: 'id, campId',
    });
    this.version(2).stores({ meteo: 'clau' });
    this.version(3).stores({ targetes: 'campId' });
    this.version(4).stores({ jugadors: 'id', notes: 'id, campId', sinc: 'clau' });
    this.version(5).stores({ practiques: 'id, joc', reptes: 'id', videos: 'id, quan' });
    this.version(6).stores({ retrats: 'clau' });
    this.version(7).stores({ rastres: 'rondaId', directes: 'codi' });
    this.version(8).stores({ fotosCamp: 'id, campId' });
  }
}
export const bd = new Bd();

export const PERFIL_INICIAL: Perfil = {
  id: 'jo', nom: '', hi: null, teeColor: 'groc', genere: 'home', unitat: 'm', tema: 'auto',
  competicio: false, pantallaEncesa: true, configurat: false, rondesDesDeCopia: 0, ultimaCopia: null,
  foto: null, accent: 'verd', inici: ['jugar', 'preferits', 'temps', 'handicap', 'coach', 'rondes'], statsAmagades: [], detall: 'normal' as const, avisos: true,
};
/** Els perfils de versions anteriors no tenen els camps nous. */
export const completaPerfil = (p: Partial<Perfil>): Perfil => ({ ...PERFIL_INICIAL, ...p });

export function palsInicials(id: (ordre: number) => string): Pal[] {
  const l: [Pal['tipus'], string][] = [
    ['driver', 'Driver'], ['fusta', 'Fusta 3'], ['fusta', 'Fusta 5'], ['hibrid', 'Híbrid 4'], ['ferro', 'Ferro 5'], ['ferro', 'Ferro 6'], ['ferro', 'Ferro 7'],
    ['ferro', 'Ferro 8'], ['ferro', 'Ferro 9'], ['wedge', 'Pitching wedge'], ['wedge', 'Gap wedge'], ['wedge', 'Sand wedge'], ['wedge', 'Lob wedge'], ['putter', 'Putter'],
  ];
  return l.map(([tipus, nom], ordre) => ({ id: id(ordre), ordre, tipus, nom, marca: '', model: '', loft: null, vara: '', flexibilitat: '', any: null, distanciaDeclarada: null, actiu: true, notes: '' }));
}

/** Perfil i bossa de sortida. Els pals tenen identificador fix: si dos telèfons els creen alhora, són els mateixos. */
export async function sembra(db: Bd = bd) {
  await db.transaction('rw', db.perfil, db.pals, async () => {
    if (await db.perfil.get('jo')) return;
    await db.perfil.add(PERFIL_INICIAL);
    if ((await db.pals.count()) === 0) await db.pals.bulkAdd(palsInicials((n) => `inicial-${n}`));
  });
}
export async function inicialitza() {
  await sembra();
  await recuperaRonda();
}

/**
 * IndexedDB és asíncrona: si iOS tanca l'app mil·lisegons després d'un toc, l'escriptura es pot perdre.
 * Per això cada canvi de la ronda s'escriu abans a localStorage, que és síncron, i se n'esborra
 * quan la base de dades el confirma. En arrencar, el que hi quedi es recupera.
 */
const PENDENT = clauUsuari('ronda-pendent');
let darrera: Ronda | null = null;
export async function desaRonda(r: Ronda) {
  darrera = r;
  try { localStorage.setItem(PENDENT, JSON.stringify(r)); } catch { /* sense espai: queda IndexedDB */ }
  await bd.rondes.put(r);
  if (darrera === r) try { localStorage.removeItem(PENDENT); } catch { /* mode privat */ }
}
/** Abans de substituir o esborrar dades: un canvi pendent d'abans no s'ha de barrejar amb les noves. */
export function oblidaPendent() { darrera = null; try { localStorage.removeItem(PENDENT); } catch { /* mode privat */ } }
export async function recuperaRonda() {
  try {
    const t = localStorage.getItem(PENDENT);
    if (!t) return;
    const r = JSON.parse(t) as Ronda;
    // Només si la ronda encara hi és: no ha de ressuscitar res d'esborrat. Tampoc ha de reobrir una ronda ja acabada
    await bd.transaction('rw', bd.rondes, async () => {
      const ara = await bd.rondes.get(r.id);
      if (ara && (ara.estat === 'en_curs' || r.estat === 'acabada')) await bd.rondes.put(r);
    });
    localStorage.removeItem(PENDENT);
  } catch { /* la ronda desada a IndexedDB continua sent bona */ }
}
export const canviaPerfil = (c: Partial<Perfil>) => bd.perfil.update('jo', c);

/** Safari de vegades es nega a desar un Blob a la base de dades (sempre en navegació privada). Llavors es desen els bytes. */
export async function desaVideo(d: Bd, x: Omit<VideoSwing, 'blob'>, blob: Blob) {
  try { await d.videos.put({ ...x, blob }); }
  catch (e) { if ((e as Error).name === 'QuotaExceededError') throw e; await d.videos.put({ ...x, blob: { dades: await blob.arrayBuffer(), tipus: blob.type } }); }
}
