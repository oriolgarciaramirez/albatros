import { describe, expect, it } from 'vitest';
import { ambResultat, csvRonda, diferencialRonda, foratsDeRonda, gir, handicapJocProposat, totals, troba } from '../src/lib/ronda';
import { consells, estadisticaPal, filtraRondes, recomanaPal, resum } from '../src/lib/estadistiques';
import { palsInicials } from '../src/lib/bd';
import type { Cop } from '../src/tipus';
import { jugaTot, ronda } from './ajuda';

const jo = (r: ReturnType<typeof ronda>) => r.jugadors[0]!;
describe('totals', () => {
  it('tot pars: 36 punts', () => { const r = jugaTot(ronda(), 0); expect(totals(r, jo(r))).toMatchObject({ respecte: 0, punts: 36, complet: true, net: 72 }); });
  it('bola aixecada: 0 punts, fora del total i sense net', () => {
    const r = ambResultat(jugaTot(ronda(), 0), 'jo', 1, { cops: null, aixecada: true });
    expect(totals(r, jo(r))).toMatchObject({ punts: 34, aixecades: 1, net: null, cops: 68, respecte: 0 });
  });
  it('9 forats de la segona meitat', () => {
    const r = jugaTot(ronda({ foratsJugats: [10, 11, 12, 13, 14, 15, 16, 17, 18], handicapJoc: 3 }), 1);
    expect(foratsDeRonda(r).map((f) => f.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(totals(r, jo(r))).toMatchObject({ jugats: 9, respecte: 9, punts: 12 });
  });
  it('mai més putts que cops', () => { const r = ambResultat(ambResultat(ronda(), 'jo', 1, { putts: 3 }), 'jo', 1, { cops: 2 }); expect(troba(r, 'jo', 1)!.putts).toBe(2); });
});
describe('diferencial de la ronda', () => {
  it('es calcula amb totes les dades', () => { const r = jugaTot(ronda({ handicapCamp: 18, handicapJoc: 18 }), 1); expect(diferencialRonda(r)).toEqual({ valor: 18, ajustat: 90 }); });
  it('explica per què no es calcula', () => {
    const m = (r: ReturnType<typeof ronda>) => (diferencialRonda(r) as { motiu: string }).motiu;
    const p = jugaTot(ronda(), 0);
    expect(m({ ...p, estat: 'en_curs' })).toBe('no_acabada');
    expect(m({ ...p, copia: { ...p.copia, tipus: 'pitch_and_putt' } })).toBe('pitch_and_putt');
    expect(m(jugaTot(ronda({ foratsJugats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }), 0))).toBe('nou_forats');
    expect(m(jugaTot(ronda({ slope: null }), 0))).toBe('sense_valoracio');
    expect(m(jugaTot(ronda({ cr: null }), 0))).toBe('sense_valoracio');
    expect(m(ronda())).toBe('incompleta');
  });
});
it('hàndicap de joc proposat en 9 forats: la meitat, arrodonida al final', () => {
  expect(handicapJocProposat(18.6, 100, 18)).toBe(19);
  expect(handicapJocProposat(18.6, 100, 9)).toBe(9);
  expect(handicapJocProposat(-3, 100, 9)).toBe(-1);
  expect(handicapJocProposat(null, 100, 9)).toBeNull();
});
it('GIR calculat i corregible', () => {
  const x = (c: object) => troba(ambResultat(ronda(), 'jo', 1, c), 'jo', 1);
  expect(gir(x({ cops: 4, putts: 2 }), 4)).toBe(true);
  expect(gir(x({ cops: 4, putts: 1 }), 4)).toBe(false);
  expect(gir(x({ cops: 4 }), 4)).toBeNull();
  expect(gir(x({ cops: 4, putts: 1, girManual: true }), 4)).toBe(true);
});
it('CSV amb separador de punt i coma i camps escapats', () => {
  const r = ronda(); r.jugadors[0]!.nom = 'Pau; "el llarg"';
  const l = csvRonda(ambResultat(r, 'jo', 1, { cops: 5 })).split('\r\n');
  expect(l).toHaveLength(20);
  expect(l[1]).toBe('"Pau; ""el llarg""";1;4;1;400;5;no;1;;;;;;');
});
describe('estadístiques', () => {
  it('els forats sense dada no compten com a zero', () => {
    const r = ambResultat(ambResultat(jugaTot(ronda(), 0), 'jo', 1, { putts: 2, penalitats: 1 }), 'jo', 2, { putts: 1 });
    const s = resum([r]);
    expect(s.gir).toEqual({ valor: 50, mostra: 2, unitat: 'forats' });
    expect(s.penalitats).toEqual({ valor: 18, mostra: 1, unitat: 'forats' });
    expect(s.puttsRonda).toEqual({ valor: null, mostra: 0, unitat: 'rondes' });
    expect(s.carrers.valor).toBeNull();
    expect(s.scrambling).toMatchObject({ valor: 100, mostra: 1 });
  });
  it('distribució i mitjanes', () => {
    const s = resum([jugaTot(ronda(), (i) => (i === 0 ? -1 : i === 3 ? -2 : i === 5 ? 3 : 0))]);
    expect(s.distribucio.map((d) => d.n)).toEqual([1, 1, 15, 0, 1]);
    expect(s.mitjanaPar[3]).toMatchObject({ valor: 3, mostra: 4 });
  });
  it('no barreja golf i pitch and putt', () => {
    const g = ronda(), p = { ...ronda(), copia: { ...ronda().copia, tipus: 'pitch_and_putt' as const } };
    expect(filtraRondes([g, p], { periode: 'tot', campId: 'tots', tipus: 'golf' })).toEqual([g]);
    expect(filtraRondes([g], { periode: '30', campId: 'tots', tipus: 'golf' }, new Date('2026-12-22'))).toEqual([]);
  });
});
describe('pals', () => {
  let n = 0;
  const pals = palsInicials(() => String(n++));
  const cop = (palId: string, metres: number): Cop => ({ id: String(Math.random()), numeroForat: 1, palId, inici: { lat: 41, lng: 2 }, final: { lat: 41, lng: 2 }, metres, precisio: 5, quan: '' });
  const amb = (...c: Cop[]) => [{ ...ronda(), cops: c }];
  it('la mitjana només surt a partir de 5 cops', () => {
    expect(estadisticaPal(amb(...[140, 142, 138, 140].map((m) => cop('6', m))), '6')).toMatchObject({ cops: 4, mitjana: null });
    expect(estadisticaPal(amb(...[140, 142, 138, 140, 145].map((m) => cop('6', m))), '6')).toMatchObject({ cops: 5, mitjana: 141 });
  });
  it('sense dades suficients no recomana res', () => {
    expect(recomanaPal(140, pals, [])).toBeNull();
    expect(recomanaPal(140, pals, amb(...Array(4).fill(0).map(() => cop('6', 140))))).toBeNull();
    const cinc = amb(...Array(5).fill(0).map(() => cop('6', 140)));
    expect(recomanaPal(143, pals, cinc)!.pal.nom).toBe('Ferro 7');
    expect(recomanaPal(220, pals, cinc)).toBeNull();
    expect(recomanaPal(140, pals.map((p) => ({ ...p, actiu: false })), cinc)).toBeNull();
  });
  it('joc inicial: 14 pals, sense marques ni distàncies', () => { expect(pals).toHaveLength(14); expect(pals.every((p) => !p.marca && p.distanciaDeclarada === null)).toBe(true); });
});
it('consells: només amb 5 rondes, com a màxim tres i amb origen', () => {
  const dolenta = () => { let r = jugaTot(ronda(), 1); for (const n of r.foratsJugats) r = ambResultat(r, 'jo', n, { putts: 3, penalitats: n % 4 ? 0 : 1, carrer: 'dreta' }); return r; };
  expect(consells([1, 2, 3, 4].map(dolenta))).toEqual([]);
  const c = consells([1, 2, 3, 4, 5].map(dolenta));
  expect(c).toHaveLength(3);
  expect(c[0]!.titol).toBe('Redueix els tres putts');
  expect(c.every((x) => /\d/.test(x.origen))).toBe(true);
});
