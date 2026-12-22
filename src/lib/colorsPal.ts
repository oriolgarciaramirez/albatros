import type { TipusPal } from '../tipus';

export type ColorsPal = { cap: string; vara: string; grip: string };
/** Colors genèrics de cada tipus de pal, per al dibuix. Aquí i no a l'avatar perquè la vista plana no hagi de carregar Three.js */
export const COLORS_PAL: Record<TipusPal, ColorsPal> = {
  driver: { cap: '#16191c', vara: '#1c1f22', grip: '#1a1a1a' }, fusta: { cap: '#16191c', vara: '#1c1f22', grip: '#1a1a1a' }, hibrid: { cap: '#23282c', vara: '#1c1f22', grip: '#1a1a1a' },
  ferro: { cap: '#c4c9cd', vara: '#c2c6ca', grip: '#1a1a1a' }, wedge: { cap: '#a9afb4', vara: '#c2c6ca', grip: '#1a1a1a' }, putter: { cap: '#8f979d', vara: '#c2c6ca', grip: '#2a2a2a' },
};
export const COLORS_BOSSA = { c1: '#14382a', c2: '#e8e2d0' };
