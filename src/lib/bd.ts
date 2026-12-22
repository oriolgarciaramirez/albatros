import Dexie, { type EntityTable } from 'dexie';
import type { Camp, CorreccioPosicions, CorreccioPreu, Material, Pal, Perfil, Ronda } from '../tipus';
import type { Previsio } from './meteo';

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

  constructor(nom = 'albatros') {
    super(nom);
    // Per canviar l'esquema: afegeix version(3) amb el seu upgrade i no toquis les anteriors.
    this.version(1).stores({
      perfil: 'id', pals: 'id, ordre', material: 'id, categoria', rondes: 'id, data, estat, campId',
      campsManuals: 'id', preferits: 'campId', posicions: 'clau, recorregutId', preus: 'id, campId',
    });
    this.version(2).stores({ meteo: 'clau' });
  }
}
export const bd = new Bd();

export const PERFIL_INICIAL: Perfil = {
  id: 'jo', nom: '', hi: null, teeColor: 'groc', genere: 'home', unitat: 'm', tema: 'auto',
  competicio: false, pantallaEncesa: true, configurat: false, rondesDesDeCopia: 0, ultimaCopia: null,
};

export const NOM_TIPUS_PAL: Record<Pal['tipus'], string> = { driver: 'Driver', fusta: 'Fusta', hibrid: 'Híbrid', ferro: 'Ferro', wedge: 'Wedge', putter: 'Putter' };
/** Joc habitual, sense marques ni distàncies. */
export function palsInicials(id: () => string): Pal[] {
  const l: [Pal['tipus'], string][] = [
    ['driver', 'Driver'], ['fusta', 'Fusta 3'], ['fusta', 'Fusta 5'], ['hibrid', 'Híbrid 4'], ['ferro', 'Ferro 5'], ['ferro', 'Ferro 6'], ['ferro', 'Ferro 7'],
    ['ferro', 'Ferro 8'], ['ferro', 'Ferro 9'], ['wedge', 'Pitching wedge'], ['wedge', 'Gap wedge'], ['wedge', 'Sand wedge'], ['wedge', 'Lob wedge'], ['putter', 'Putter'],
  ];
  return l.map(([tipus, nom], ordre) => ({ id: id(), ordre, tipus, nom, marca: '', model: '', loft: null, vara: '', flexibilitat: '', any: null, distanciaDeclarada: null, actiu: true, notes: '' }));
}

export async function inicialitza(nouId: () => string) {
  await bd.transaction('rw', bd.perfil, bd.pals, async () => {
    if (!(await bd.perfil.get('jo'))) {
      await bd.perfil.add(PERFIL_INICIAL);
      if ((await bd.pals.count()) === 0) await bd.pals.bulkAdd(palsInicials(nouId));
    }
  });
}
export const canviaPerfil = (c: Partial<Perfil>) => bd.perfil.update('jo', c);
