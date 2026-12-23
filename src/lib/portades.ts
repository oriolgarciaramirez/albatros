import dades from '../../dades/portades.json';
import type { Camp, Ronda } from '../tipus';

const NOM_MOSTRA = 'Fontanals Golf Club', PORTADES = dades as Record<string, number[]>;
export type PortadaCamp = { campId: string; camp: string; url: string; meu: boolean };
/** Quina imatge surt a l'inici: la del camp on es juga, la del primer preferit que en té o la d'un camp de mostra. Cada dia, un forat diferent. */
export function triaPortada(enCurs: Pick<Ronda, 'campId' | 'copia'> | undefined, pref: Pick<Camp, 'id' | 'nom'>[], dia: number, l = PORTADES): PortadaCamp | null {
  const fes = (campId: string, camp: string, meu: boolean): PortadaCamp | null => { const n = l[campId]?.length ?? 0; return n ? { campId, camp, meu, url: `${import.meta.env.BASE_URL}portades/${campId}-${(dia % n) + 1}.webp` } : null; };
  if (enCurs) { const p = fes(enCurs.campId, enCurs.copia.campNom, true); if (p) return p; }
  for (const c of pref) { const p = fes(c.id, c.nom, true); if (p) return p; }
  return fes('fontanals', NOM_MOSTRA, false);
}
