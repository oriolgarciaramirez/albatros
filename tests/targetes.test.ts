import { describe, expect, it } from 'vitest';
import type { Pal, Ronda } from '../src/tipus';
import { ambResultat } from '../src/lib/ronda';
import { COMPOSICIONS, dadesTargeta, teComposicio } from '../src/lib/targetes';
import { jugaTot, ronda } from './ajuda';

const SOBRE = [0, 1, -1, 0, 0, 2, 1, 0, -1, 0, 1, 0, -2, 1, 0, 0, 1, 0], pals = [{ id: 'd', tipus: 'driver', nom: 'Driver', loft: 10 }, { id: 'p', tipus: 'putter', nom: 'Putter', loft: 3 }] as unknown as Pal[];
const feta = (o: Partial<Ronda>, sobre: (i: number) => number, putts = true) => { let r = jugaTot({ ...ronda(), ...o }, sobre); if (putts) r.foratsJugats.forEach((n, i) => { r = ambResultat(r, 'jo', n, { putts: i % 3 ? 2 : 1, carrer: i % 2 ? 'centre' : 'dreta' }); }); return r; };
const D = (r: Ronda, totes: Ronda[] = [], nous: Parameters<typeof dadesTargeta>[6] = []) => dadesTargeta(r, null, [], pals, 'm', totes, nous);
const cop = (id: string, metres: number, palId: string | null = 'd') => ({ id, numeroForat: 1, palId, inici: { lat: 41, lng: 2 }, final: { lat: 41 + metres / 111320, lng: 2 }, metres, precisio: 4, quan: '2026-10-04T08:10:00.000Z' }) as Ronda['cops'][number];

describe('targetes per compartir', () => {
  it('els carrers només compten als par 4 i 5, i els percentatges porten la seva mostra', () => {
    const d = D(feta({}, (i) => SOBRE[i]!)); const llargs = d.llista.map((f, i) => [f.par > 3, i % 2] as const).filter(([l]) => l);
    expect(d.carrers).toEqual({ de: llargs.length, fets: llargs.filter(([, k]) => k).length }); expect(d.putts).toEqual({ total: 30, forats: 18 }); expect(d.girs!.de).toBe(18);
    expect([d.millor!.n, d.millor!.d, d.pitjor!.n, d.pitjor!.d]).toEqual([13, -2, 6, 2]); expect([d.eagles, d.birdies, d.pars, d.bogeys, d.dobles]).toEqual([1, 2, 9, 5, 1]);
  });
  it('sense putts, carrers ni rondes anteriors no s\'inventa cap xifra', () => {
    const d = D(feta({}, () => 0, false)); expect([d.carrers, d.girs, d.putts, d.mitjanaCop, d.comparada, d.metres, d.pitjor]).toEqual([null, null, null, null, null, null, null]);
    expect(COMPOSICIONS.filter((c) => teComposicio(d, c))).toEqual(['resum', 'detall', 'evolucio', 'moments']);
  });
  it('compara només amb rondes acabades abans, amb els mateixos forats i senceres', () => {
    const avui = feta({ id: 'avui', data: '2026-12-01T08:00:00.000Z' }, () => 0), f = (id: string, data: string, x: number, o: Partial<Ronda> = {}) => feta({ id, data, ...o }, (i) => (i < x ? 1 : 0));
    const d = D(avui, [avui, f('a', '2026-10-01T08:00:00.000Z', 4), f('b', '2026-11-01T08:00:00.000Z', 8), f('futura', '2026-12-05T08:00:00.000Z', 18), f('nou', '2026-10-05T08:00:00.000Z', 9, { foratsJugats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }), f('encurs', '2026-10-06T08:00:00.000Z', 18, { estat: 'en_curs' })]);
    expect(d.abans.map((x) => x.respecte)).toEqual([4, 8]); expect(d.comparada).toMatchObject({ ambit: 'camp', rondes: 2 }); expect(d.comparada!.mitjana.respecte).toBe(6); expect(d.comparada!.avui.respecte).toBe(0);
  });
  it('amb una ronda a mig fer no hi ha comparació: el total no seria comparable', () => {
    const avui = { ...feta({ id: 'x', data: '2026-12-01T08:00:00.000Z' }, () => 0) }; avui.resultatsPerForat = avui.resultatsPerForat.slice(0, 10); expect(D(avui, [feta({ id: 'a' }, () => 1), feta({ id: 'b' }, () => 1)]).comparada).toBeNull();
  });
  it('la mitjana de cops deixa fora els putts, i el rècord no surt dues vegades', () => {
    const r = feta({ cops: [cop('1', 200), cop('2', 180), cop('3', 160), cop('4', 8, 'p')] }, (i) => SOBRE[i]!), d = D(r, [], [{ id: 'llarg', n: 200, rondaId: 'r', data: r.data, palId: 'd' }]);
    expect(d.mitjanaCop!.cops).toBe(3); expect(Math.round(d.mitjanaCop!.metres)).toBe(180); expect(d.moments.map((m) => m.tipus)).toEqual(['forat', 'record', 'ratxa', 'putts', 'forat', 'forat']);
  });
});
