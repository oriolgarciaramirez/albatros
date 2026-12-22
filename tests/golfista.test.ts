import 'fake-indexeddb/auto';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { avatarDe, AVATAR_INICIAL } from '../src/avatar/tipus';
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
  it('les figures hi són, s\'obren i pesen menys de 700 kB', () => {
    for (const f of ['h', 'd']) { const r = `public/avatar/${f}.bin`; expect(existsSync(r)).toBe(true); const b = readFileSync(r); expect(b.length).toBeLessThan(700_000); expect(gunzipSync(b).length).toBeGreaterThan(b.length); }
  });
});
