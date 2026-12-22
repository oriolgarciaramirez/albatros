import type { Pal } from '../tipus';
import { tr } from './i18n';

export const TIPUS_PAL = ['driver', 'fusta', 'hibrid', 'ferro', 'wedge', 'putter'] as const;
export const nomTipusPal = (t: Pal['tipus']): string => ({ driver: tr`Driver`, fusta: tr`Fusta`, hibrid: tr`Híbrid`, ferro: tr`Ferro`, wedge: tr`Wedge`, putter: tr`Putter` })[t];
/** Els pals de fàbrica es desen en català («Ferro 7»). En pantalla surten en l'idioma triat. */
export const nomPal = (p: Pick<Pal, 'nom'>) => { const m = p.nom.match(/^(Fusta|Híbrid|Ferro) (\d+)$/); return !m ? p.nom : m[1] === 'Fusta' ? tr`Fusta ${m[2]}` : m[1] === 'Híbrid' ? tr`Híbrid ${m[2]}` : tr`Ferro ${m[2]}`; };
/** Joc habitual, sense marques ni distàncies. */
export const nomPalDe = (l: Pal[], id: string | null) => { const p = l.find((x) => x.id === id); return p ? nomPal(p) : tr`Pal esborrat`; };
