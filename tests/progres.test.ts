import { describe, expect, it } from 'vitest';
import { comparaRondes, copsDelCamp, progresObjectiu, rendimentForats, valorMetrica } from '../src/lib/progres';
import { ambResultat } from '../src/lib/ronda';
import type { Cop, Objectiu } from '../src/tipus';
import { jugaTot, ronda } from './ajuda';

const amb = (id: string, sobre: number | ((i: number) => number), dia: string, putts?: number) => { let r = jugaTot(ronda({ id, data: `2026-${dia}T08:00:00.000Z` }), sobre); if (putts) for (const n of r.foratsJugats) r = ambResultat(r, 'jo', n, { putts }); return r; };
describe('comparar rondes', () => {
  it('diu qui guanya en cada dada, i respecta si és millor més o menys', () => { const { files, forats } = comparaRondes(amb('a', 0, '10-01', 2), amb('b', 1, '10-02', 2)), f = (n: string) => files.find((x) => x.nom === n)!; expect(f('Cops')).toMatchObject({ a: '72', b: '90', millor: 'a' }); expect(f('Punts Stableford')).toMatchObject({ a: '36', b: '18', millor: 'a' }); expect(f('Putts').millor).toBeNull(); expect(forats).toHaveLength(18); });
  it('no compara totals de rondes amb forats diferents o a mitges', () => { const mig = ambResultat(ronda({ id: 'm' }), 'jo', 1, { cops: 4 }), c = comparaRondes(amb('a', 0, '10-01'), mig); expect(c.mateixosForats).toBe(false); expect(c.files.find((x) => x.nom === 'Cops')!.millor).toBeNull(); });
  it('en un altre recorregut no hi ha forat a forat, i el que no s\'ha apuntat no surt', () => { const c = comparaRondes(amb('a', 0, '10-01'), { ...amb('b', 1, '10-02'), campId: 'z' }); expect(c.forats).toBeNull(); expect(c.files.some((f) => f.nom === 'Putts' || f.nom === 'Carrers')).toBe(false); });
});
it('rendiment per forat: mitjana, millor i boles aixecades com a doble bogey', () => { const b = ambResultat(amb('b', 1, '10-02'), 'jo', 1, { aixecada: true, cops: null }), r = rendimentForats([amb('a', 0, '10-01'), b], 'c', 'rec'); expect(r).toHaveLength(18); expect(r[0]).toMatchObject({ numero: 1, vegades: 2, sobrePar: 1, millor: 4, gir: null }); expect(r[1]!.sobrePar).toBe(0.5); expect(rendimentForats([b], 'altre', 'rec')).toEqual([]); });
describe('objectius', () => {
  const o = (x: Partial<Objectiu>): Objectiu => ({ id: 'o', metrica: 'respecte18', tipus: 'golf', meta: 10, inici: 20, creat: '', ...x });
  it('el valor surt de les últimes cinc rondes del mateix tipus de camp', () => { const rs = [9, 1, 1, 1, 1, 1].map((s, i) => amb(`r${i}`, s, `10-0${i + 1}`)); expect(valorMetrica(rs, 'respecte18', 'golf')).toEqual({ valor: 18, rondes: 5 }); expect(valorMetrica(rs, 'puttsRonda', 'golf').valor).toBeNull(); expect(valorMetrica(rs, 'gir', 'pitch_and_putt')).toEqual({ valor: null, rondes: 0 }); });
  it('progrés cap avall i cap amunt, sense passar de 0 ni d\'1', () => { expect(progresObjectiu(o({}), 15)).toEqual({ fet: false, part: 0.5 }); expect(progresObjectiu(o({}), 25)).toEqual({ fet: false, part: 0 }); expect(progresObjectiu(o({}), 9)).toEqual({ fet: true, part: 1 }); expect(progresObjectiu(o({ metrica: 'gir', inici: 20, meta: 40 }), 30)).toEqual({ fet: false, part: 0.5 }); expect(progresObjectiu(o({}), null)).toBeNull(); });
});
it('mapa de cops: filtra per forat i pal, i deixa fora els que el GPS no va situar bé', () => { const c = (id: string, o: Partial<Cop>): Cop => ({ id, numeroForat: 1, palId: 'p', inici: { lat: 41, lng: 2 }, final: { lat: 41.001, lng: 2 }, metres: 111, precisio: 5, quan: '', ...o }), r = ronda({ cops: [c('1', {}), c('2', { numeroForat: 2 }), c('3', { palId: 'q' }), c('4', { precisio: 40 }), c('5', { noCompta: true })] }); expect(copsDelCamp([r], 'c', 'rec', null, null)).toHaveLength(3); expect(copsDelCamp([r], 'c', 'rec', 1, { id: 'p' })).toHaveLength(1); });
