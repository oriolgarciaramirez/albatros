import { describe, expect, it } from 'vitest';
import { comparaRonda, faltaRepartir, historialCamp, historialForat, matchPlay, onPerdoCops, skins, tendencia, textMatch, textPartida } from '../src/lib/partida';
import { ambResultat, totals } from '../src/lib/ronda';
import { jugaTot, ronda } from './ajuda';
import type { Ronda } from '../src/tipus';

const amb = (o: Partial<Ronda>, hs: number[] = [0, 0]) => ronda({ ...o, jugadors: hs.map((h, i) => ({ id: i ? `j${i}` : 'jo', nom: ['Riu', 'Marta', 'Pau', 'Anna'][i]!, hi: h, handicapJoc: h, jo: !i })) });
const posa = (r: Ronda, t: (number | null | 'x')[][]) => t.reduce((a, fila, i) => fila.reduce<Ronda>((b, c, j) => (c === null ? b : ambResultat(b, j ? `j${j}` : 'jo', i + 1, c === 'x' ? { cops: null, aixecada: true } : { cops: c })), a), r);
const M = (r: Ronda) => matchPlay(r, r.jugadors[0]!, r.jugadors[1]!);

describe('match play', () => {
  it('compta forats, empats i boles aixecades', () => {
    const m = M(posa(amb({}), [[4, 5], [4, 4], ['x', 7], ['x', 'x'], [3, 6]]));
    expect(m).toMatchObject({ amunt: 1, jugats: 5, queden: 13, tancat: null }); expect(m.forats.slice(0, 6)).toEqual(['a', 'e', 'b', 'e', 'a', null]);
  });
  it('es tanca quan ja no es pot remuntar, i el que ve després no canvia el resultat', () => {
    const r = posa(amb({}), Array.from({ length: 12 }, (_, i) => (i < 10 ? [3, 4] : [9, 4])));
    expect(M(r).tancat).toEqual({ amunt: 10, queden: 8 }); expect(textMatch(M(r), 'Riu', 'Marta')).toBe('Riu guanya 10 i 8');
  });
  it('final al 18: per un, empat i dormie', () => {
    const tot = (f: (i: number) => [number, number], n = 18) => posa(amb({}), Array.from({ length: n }, (_, i) => f(i)));
    expect(textMatch(M(tot((i) => (i === 17 ? [3, 4] : [4, 4]))), 'Riu', 'Marta')).toBe('Riu guanya per 1');
    expect(textMatch(M(tot(() => [4, 4])), 'Riu', 'Marta')).toBe('Empat');
    expect(textMatch(M(tot((i) => (i === 0 ? [5, 4] : [4, 4]), 17)), 'Riu', 'Marta')).toBe('Marta 1 amunt, dormie');
  });
  it('el de més hàndicap rep la diferència als forats més difícils; a cops bruts, no', () => {
    const t = [[4, 5], [4, 5], [4, 5]];
    expect(M(posa(amb({}, [10, 12]), t)).forats.slice(0, 3)).toEqual(['e', 'e', 'a']);
    expect(M(posa(amb({ ambHandicap: false }, [10, 12]), t)).forats.slice(0, 3)).toEqual(['a', 'a', 'a']);
    expect(M(posa(amb({}, [-2, 0]), t)).forats.slice(0, 3)).toEqual(['e', 'e', 'a']);
  });
});
describe('skins', () => {
  it('els empats s\'acumulen i s\'atura on falta un resultat', () => {
    const s = skins(posa(amb({}, [0, 0, 0]), [[4, 4, 5], [4, 4, 4], [3, 4, 4], [5, 4, 5], [4, 4, null]]));
    expect(s.guanyats).toEqual({ jo: 3, j1: 1, j2: 0 }); expect(s.acumulats).toBe(0); expect(s.forats).toHaveLength(4);
  });
  it('si tots aixequen la bola, s\'acumula', () => expect(skins(posa(amb({}), [['x', 'x'], [4, 5]])).guanyats).toEqual({ jo: 2, j1: 0 }));
  it('text de la partida', () => expect(textPartida(posa(amb({ modalitat: 'skins' }), [[4, 5], [4, 4]]))).toBe('Riu 1 · Marta 0 · 1 acumulats'));
  it('avisa si no es poden repartir els cops', () => {
    const r = amb({}, [0, 5]); r.copia.recorregut.forats.forEach((f) => { f.handicap = null; });
    expect(faltaRepartir(r)).toBe(true); expect(faltaRepartir({ ...r, ambHandicap: false })).toBe(false);
  });
});
describe('historial', () => {
  const a = { ...jugaTot(ronda({ id: 'a', data: '2026-01-01T09:00:00Z' }), (i) => (i === 2 ? 3 : 0)) }, b = { ...jugaTot(ronda({ id: 'b', data: '2026-02-01T09:00:00Z' }), (i) => (i === 2 ? 2 : 1)) };
  const nou = { ...jugaTot({ ...ronda({ id: 'n', data: '2026-03-01T09:00:00Z' }), foratsJugats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, -1) };
  it('millor i mitjana només amb 18 forats complets', () => {
    const h = historialCamp([a, b, nou, { ...a, id: 'z', campId: 'altre' }], 'c');
    expect(h.rondes.map((r) => r.id)).toEqual(['n', 'b', 'a']); expect(h.millor).toMatchObject({ respecte: 3, r: { id: 'a' } }); expect(h.mitjana).toBe((3 + 19) / 2); expect(h.comptades).toBe(2);
    expect(h.pitjors[0]).toMatchObject({ numero: 3, vegades: 3 });
  });
  it('per forat', () => expect(historialForat([a, b, nou], 'c', 'rec', 3)).toMatchObject({ vegades: 3, millor: 2, ultims: [{ cops: 2 }, { cops: 5 }, { cops: 6 }] }));
  it('en camps de 9, la segona volta és el mateix forat', () => { const d = structuredClone(a); d.copia.recorregut.dobleVolta = true; expect(historialForat([d], 'c', 'rec', 12).vegades).toBe(2); });
  it('compara amb les teves altres rondes', () => { expect(comparaRonda(b, [a, b, nou])).toEqual({ mitjana: 3, rondes: 1 }); expect(comparaRonda(nou, [a, b, nou])).toBeNull(); });
});
describe('on perdo cops', () => {
  it('la suma quadra exactament amb els cops sobre el par', () => {
    let r = ronda(); const k = [[4, 2, 0], [6, 2, 1], [5, 1, 0], [8, 3, 1], [3, 1, 0], [7, 2, 0]];
    k.forEach(([cops, putts, penalitats], i) => { r = ambResultat(r, 'jo', i + 1, { cops: cops!, putts: putts!, penalitats: penalitats! }); });
    const x = onPerdoCops([r]); expect(x.forats).toBe(6); expect((x.total / 18) * 6).toBeCloseTo(totals(r, r.jugadors[0]!).respecte, 9);
    expect(x.perdues.map((p) => p.cops)).toEqual([...x.perdues.map((p) => p.cops)].sort((p, q) => q - p));
  });
  it('sense putts no s\'inventa res', () => expect(onPerdoCops([jugaTot(ronda(), 1)])).toMatchObject({ forats: 0, total: 0, carrer: null }));
  it('tendència', () => {
    const l = [5, 5, 1, 1].map((d, i) => ({ ...jugaTot(ronda(), d), data: `2026-0${i + 1}-01T00:00:00Z` }));
    expect(tendencia(l)).toEqual({ ara: 18, abans: 90, rondes: 2 }); expect(tendencia(l.slice(0, 3))).toBeNull();
  });
});
