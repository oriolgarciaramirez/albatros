import type { Avatar, PecaCara, Perfil } from '../tipus';

export const CABELLS = ['cap', 'rapat', 'curt', 'pentinat', 'serrell', 'ondulat', 'arrissat', 'mitja', 'llarg', 'cua', 'monyo'] as const;
export const BARBES = ['cap', 'ombra', 'curta', 'plena', 'bigoti', 'perilla'] as const;
export const ULLERES = ['cap', 'rodones', 'vista', 'fines', 'sol'] as const;
const P = (f = 0): PecaCara => ({ f, mida: 0, y: 0, sep: 0, gir: 0 });
export const AVATAR_INICIAL: Avatar = {
  v: 2, sexe: 'h', pes: 0, alt: 0, pell: '#e8b592', cara: 0, ulls: '#5b3d22', ull: P(0), cella: P(0), nas: P(0), boca: P(0), cabell: 'curt', girat: false, colorCabell: '#3a2618', barba: 'cap', barbaMida: 0, ulleres: 'cap', barret: 'gorra', guant: true,
  colors: { polo: '#14543a', coll: '#14543a', pantalo: '#e9e3d3', sabata: '#f7f7f4', sola: '#20392c', barret: '#f4f4ef', guant: '#fafafa', cinturo: '#5a3a22' },
};
/** El golfista de l'usuari. Si no n'ha fet cap, un de sortida que només mira si juga des de tees de dona. D'un golfista d'abans es queda el que té equivalent: pell, cabell, barba, ulleres i roba. */
export function avatarDe(p: Pick<Perfil, 'avatar' | 'genere'>): Avatar {
  const base: Avatar = p.genere === 'dona' ? { ...AVATAR_INICIAL, sexe: 'd', cabell: 'cua', cella: P(2), boca: P(4) } : AVATAR_INICIAL, a = p.avatar; if (!a) return base;
  const dona = a.sexe === 'd', b: Avatar = dona ? { ...base, cella: P(2), boca: P(4) } : base; return { ...b, ...a, ...(a.v === 2 ? {} : { v: 2 as const, pes: 0, alt: 0 }), colors: { ...base.colors, ...a.colors } };
}
/** Allò que obliga a refer la malla del golfista. La resta són colors. */
export const formaCos = (a: Avatar) => JSON.stringify([a.sexe, a.pes, a.alt, a.cara, a.ull, a.cella, a.nas, a.boca, a.cabell, a.girat, a.barba, a.barbaMida, a.ulleres, a.barret, a.guant]);
