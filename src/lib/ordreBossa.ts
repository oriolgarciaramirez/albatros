import type { Pal, TipusPal } from '../tipus';

const ORDRE: TipusPal[] = ['driver', 'fusta', 'hibrid', 'ferro', 'wedge', 'putter'];
/** Mateix ordre a la vista plana, a la 3D i a la bossa del golfista: els llargs al darrere. */
export const ordenaBossa = (pals: Pal[]) => [...pals].filter((p) => p.actiu).sort((a, b) => ORDRE.indexOf(a.tipus) - ORDRE.indexOf(b.tipus) || a.ordre - b.ordre).slice(0, 14);
