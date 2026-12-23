import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { avatarDe, AVATAR_INICIAL, CABELLS, formaCos } from '../src/avatar/tipus';
import { BOQUES, CARES, CELLES, NASSOS, ULLS } from '../src/avatar/peces';
import { opcionsFigura, signatura } from '../src/lib/retrats';
import type { Pal, Perfil } from '../src/tipus';

const perfil = { id: 'jo', nom: 'Riu' } as unknown as Perfil;
const pal = (id: string, tipus: string, x: Partial<Pal> = {}) => ({ id, tipus, nom: tipus, actiu: true, ...x }) as unknown as Pal;

describe('golfista', () => {
  it('sense cap golfista fet, en dona un de sortida', () => {
    expect(avatarDe(perfil)).toEqual(AVATAR_INICIAL);
    expect(avatarDe({ genere: 'dona' } as Perfil).sexe).toBe('d');
  });
  it('completa un golfista d\'una versió amb menys camps sense tocar el que l\'usuari ha triat', () => {
    const a = avatarDe({ avatar: { barba: 'plena', colors: { polo: '#ff0000' } } } as unknown as Perfil);
    expect(a.barba).toBe('plena'); expect(a.colors.polo).toBe('#ff0000');
    expect(a.colors.pantalo).toBe(AVATAR_INICIAL.colors.pantalo); expect(a.cabell).toBe(AVATAR_INICIAL.cabell);
  });
  it('el retrat només es refà si canvia una cosa que s\'hi veu', () => {
    const pals = [pal('a', 'driver'), pal('b', 'putter')], s = signatura(opcionsFigura(perfil, pals));
    expect(signatura(opcionsFigura({ ...perfil, nom: 'Pau' } as Perfil, [...pals].reverse()))).toBe(s);
    expect(signatura(opcionsFigura({ ...perfil, esquerra: true } as Perfil, pals))).not.toBe(s);
    expect(signatura(opcionsFigura({ ...perfil, avatar: { ...AVATAR_INICIAL, barba: 'curta' } } as Perfil, pals))).not.toBe(s);
    expect(signatura(opcionsFigura(perfil, [pal('a', 'driver', { colors: { cap: '#ff0000' } } as unknown as Partial<Pal>), pals[1]!]))).not.toBe(s);
  });
  it('un golfista d\'una versió anterior conserva pell, cabell, barba, ulleres i roba, i estrena la cara nova', () => {
    const vell = { sexe: 'h', pes: 0.4, muscul: 0.7, pell: '#4a2c1c', ulls: '#3f6f93', cabell: 'ondulat', colorCabell: '#e8e6e1', barba: 'plena', ulleres: 'rodones', barret: 'cap', guant: false, colors: { polo: '#112233' } };
    const a = avatarDe({ avatar: vell } as unknown as Perfil);
    expect(a).toMatchObject({ v: 2, pell: '#4a2c1c', cabell: 'ondulat', barba: 'plena', ulleres: 'rodones', guant: false, pes: 0, alt: 0, cara: 0 }); expect(a.colors.polo).toBe('#112233'); expect(a.ull).toEqual({ f: 0, mida: 0, y: 0, sep: 0, gir: 0 });
    expect(avatarDe({ avatar: a } as Perfil)).toEqual(a);
  });
  it('el catàleg de peces no canvia d\'ordre ni s\'escurça: el que s\'ha triat hi continua sent', () => {
    expect([CARES, ULLS, CELLES, NASSOS, BOQUES].map((l) => l.length)).toEqual([6, 8, 6, 6, 8]); expect(CABELLS.length).toBe(11);
  });
  it('un canvi de color no obliga a refer la malla; un de forma, sí', () => {
    const f = formaCos(AVATAR_INICIAL);
    expect(formaCos({ ...AVATAR_INICIAL, pell: '#4a2c1c', ulls: '#3f6f93', colorCabell: '#e8e6e1', colors: { ...AVATAR_INICIAL.colors, polo: '#ffffff', sabata: '#000000' } })).toBe(f);
    for (const c of [{ cabell: 'llarg' }, { barba: 'plena' }, { pes: 0.5 }, { barret: 'cap' }, { sexe: 'd' }, { alt: 1 }, { cara: 2 }, { nas: { f: 1, mida: 0, y: 0, sep: 0, gir: 0 } }] as const) expect(formaCos({ ...AVATAR_INICIAL, ...c })).not.toBe(f);
  });
});
