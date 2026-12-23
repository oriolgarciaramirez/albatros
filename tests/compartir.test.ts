import { describe, expect, it } from 'vitest';
import { dadesCompartir, disponibles, encaixa, encaixaGran, MOSTRA, xifres } from '../src/lib/compartir';
import type { Rastre } from '../src/lib/activitat';
import { distancia } from '../src/lib/geo';
import { jugaTot, ronda } from './ajuda';

const TOT = Object.fromEntries(Object.keys(MOSTRA.aeria).map((k) => [k, true])) as typeof MOSTRA.aeria;
const base = () => jugaTot(ronda(), 0);
const t0 = Date.UTC(2026, 5, 1, 8);
const rastre = (l: [number, number, number][], metres = 5200): Rastre => ({ rondaId: 'r', punts: l.flatMap(([a, b, s]) => [a, b, t0 + s * 1000]), metres });

describe('compartir', () => {
  it('compta cada resultat al seu lloc i no barreja els eagles amb els birdies', () => {
    const sc = [-2, -1, -1, 0, 0, 0, 1, 1, 3], r = jugaTot({ ...ronda(), foratsJugats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, (i) => sc[i]!);
    const d = dadesCompartir(r, null, []); expect([d.eagles, d.birdies, d.pars, d.bogeys, d.dobles]).toEqual([1, 2, 3, 2, 1]); expect(d.respecte).toBe(1); expect(d.forats).toBe(9);
    expect(xifres(d, TOT).filter((x) => x.petita).map((x) => x.v)).toEqual(['1', '2', '3', '2', '1']);
  });
  it('el que no se sap no surt: ni distància, ni durada, ni camí', () => {
    const d = dadesCompartir(base(), null, []); expect(d.metres).toBeNull(); expect(disponibles(d).distancia).toBe(false);
    expect(xifres(d, TOT).some((x) => x.v.includes('km'))).toBe(false);
  });
  it('un tall del GPS no s\'uneix amb una línia inventada', () => {
    const d = dadesCompartir(base(), rastre([[41.6, 2, 0], [41.6002, 2, 30], [41.6004, 2, 60], [41.61, 2.01, 1500], [41.6102, 2.01, 1530]]), []);
    expect(d.traçat!.cami.map((c) => c.length)).toEqual([3, 2]);
  });
  it('encaixa sense deformar i dins de la caixa, amb qualsevol gir', () => {
    const l = [{ lat: 41.6, lng: 2 }, { lat: 41.609, lng: 2.001 }, { lat: 41.604, lng: 2.004 }], c = { x: 100, y: 200, w: 900, h: 300 };
    for (const e of [encaixa(l, 5, c), encaixa(l, 5, c, 1.1), encaixaGran(l, 5, c)]) { const p = l.map(e.f); for (const q of p) { expect(q.x).toBeGreaterThanOrEqual(100); expect(q.x).toBeLessThanOrEqual(1000); expect(q.y).toBeGreaterThanOrEqual(200); expect(q.y).toBeLessThanOrEqual(500); } expect(Math.hypot(p[0]!.x - p[1]!.x, p[0]!.y - p[1]!.y) / e.k).toBeCloseTo(distancia(l[0]!, l[1]!), -1); }
    expect(encaixaGran(l, 5, c).k).toBeGreaterThan(encaixa(l, 5, c).k);
  });
});
