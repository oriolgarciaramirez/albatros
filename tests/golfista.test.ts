import 'fake-indexeddb/auto';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { avatarDe, AVATAR_INICIAL, CABELLS, formaCos } from '../src/avatar/tipus';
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
  it('cada figura té la malla, les textures i un fitxer per a cada cabell, i vestir-la baixa poc més de 1 MB', () => {
    const d = 'public/avatar/v4/', mida = (f: string) => { expect(existsSync(d + f), f).toBe(true); return readFileSync(d + f).length; };
    for (const f of ['h', 'd']) {
      const b = readFileSync(`${d}${f}.bin`); expect(gunzipSync(b).length).toBeGreaterThan(b.length);
      const comu = [`${f}.bin`, `pell-${f}.webp`, `roba-${f}.webp`, `celles-${f}.webp`, 'pestanyes.webp', 'ull.webp', 'sabata.webp'].reduce((s, x) => s + mida(x), 0);
      for (const c of CABELLS) if (c !== 'cap' && c !== 'rapat') expect(comu + mida(`${f}-${c}.bin`) + mida(`cab-${c}.webp`), c).toBeLessThan(1_050_000);
    }
  });
  it('un canvi de color no obliga a refer la malla; un de forma, sí', () => {
    const f = formaCos(AVATAR_INICIAL);
    expect(formaCos({ ...AVATAR_INICIAL, pell: '#4a2c1c', ulls: '#3f6f93', colorCabell: '#e8e6e1', colors: { ...AVATAR_INICIAL.colors, polo: '#ffffff', sabata: '#000000' } })).toBe(f);
    for (const c of [{ cabell: 'llarg' }, { barba: 'plena' }, { pes: 0.5 }, { barret: 'cap' }, { sexe: 'd' }] as const) expect(formaCos({ ...AVATAR_INICIAL, ...c })).not.toBe(f);
  });
});
