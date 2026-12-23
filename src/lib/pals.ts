import type { Pal } from '../tipus';
import { tr } from './i18n';

export const TIPUS_PAL = ['driver', 'fusta', 'hibrid', 'ferro', 'wedge', 'putter'] as const;
export const nomTipusPal = (t: Pal['tipus']): string => ({ driver: tr`Driver`, fusta: tr`Fusta`, hibrid: tr`Híbrid`, ferro: tr`Ferro`, wedge: tr`Wedge`, putter: tr`Putter` })[t];
/** Com es diu cada grup de la bossa */
export const nomGrupPals = (t: Pal['tipus']): string => ({ driver: tr`Driver`, fusta: tr`Fustes`, hibrid: tr`Híbrids`, ferro: tr`Ferros`, wedge: tr`Wedges`, putter: tr`Putter` })[t];
/** El que es llegeix a l'etiqueta del pal: el número, l'inicial del wedge o la lletra del tipus */
export const xapaPal = (p: Pick<Pal, 'nom' | 'tipus' | 'loft'>): string => { const n = p.nom.match(/(\d+)/)?.[1]; if (p.tipus === 'driver') return 'D'; if (p.tipus === 'putter') return 'P'; if (p.tipus === 'wedge') { const m = p.nom.match(/^(pitching|gap|approach|sand|lob)/i)?.[1]?.toLowerCase(); return m ? `${m[0]!.toUpperCase()}W` : n ? `${n}°` : p.loft !== null ? `${Math.round(p.loft)}°` : 'W'; } return n ?? { fusta: 'F', hibrid: 'H', ferro: 'I' }[p.tipus as 'fusta']; };
/** Els pals de fàbrica es desen en català («Ferro 7»). En pantalla surten en l'idioma triat. */
export const nomPal = (p: Pick<Pal, 'nom'>) => { const m = p.nom.match(/^(Fusta|Híbrid|Ferro) (\d+)$/); return !m ? p.nom : m[1] === 'Fusta' ? tr`Fusta ${m[2]}` : m[1] === 'Híbrid' ? tr`Híbrid ${m[2]}` : tr`Ferro ${m[2]}`; };
/** Joc habitual, sense marques ni distàncies. */
export const nomPalDe = (l: Pal[], id: string | null) => { const p = l.find((x) => x.id === id); return p ? nomPal(p) : tr`Pal esborrat`; };
