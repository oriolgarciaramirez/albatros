import type { Avatar, Perfil } from '../tipus';

export const CABELLS = ['cap', 'rapat', 'curt', 'pentinat', 'ondulat', 'arrissat', 'mitja', 'llarg', 'cua'] as const;
export const BARBES = ['cap', 'ombra', 'curta', 'plena', 'bigoti', 'perilla'] as const;
export const AVATAR_INICIAL: Avatar = {
  sexe: 'h', pes: 0, muscul: 0.2, pell: '#e0ab88', ulls: '#5b3d22', cabell: 'pentinat', colorCabell: '#3a2618', barba: 'cap', ulleres: 'cap', barret: 'gorra', guant: true,
  colors: { polo: '#14543a', coll: '#14543a', pantalo: '#e9e3d3', sabata: '#f7f7f4', sola: '#20392c', barret: '#f4f4ef', guant: '#fafafa', cinturo: '#5a3a22' },
};
/** El golfista de l'usuari. Si no n'ha fet cap, un de sortida que només mira si juga des de tees de dona. Tolera dades d'una versió amb menys camps. La complexió és una de sola: les que s'havien triat abans no es fan servir. */
export function avatarDe(p: Pick<Perfil, 'avatar' | 'genere'>): Avatar {
  const base: Avatar = p.genere === 'dona' ? { ...AVATAR_INICIAL, sexe: 'd', cabell: 'cua' } : AVATAR_INICIAL;
  return p.avatar ? { ...base, ...p.avatar, pes: base.pes, muscul: base.muscul, colors: { ...base.colors, ...p.avatar.colors } } : base;
}
/** Allò que obliga a refer la malla del golfista. La resta són colors. */
export const formaCos = (a: Avatar) => JSON.stringify([a.sexe, a.pes, a.muscul, a.cabell, a.barba, a.ulleres, a.barret, a.guant]);
