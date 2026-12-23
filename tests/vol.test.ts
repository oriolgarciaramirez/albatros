import { describe, expect, it } from 'vitest';
import { avancVol, bolaA, reconstrueix, simplifica, simula, sortidaPer } from '../src/lib/vol';
import type { TipusPal } from '../src/tipus';

/** Mitjanes publicades per TrackMan: milles per hora, graus, rpm, alçada, angle de caiguda i vol en metres */
const T: [string, number, number, number, number, number, number][] = [
  ['PGA driver', 167, 10.9, 2686, 29, 38, 251], ['PGA fusta 3', 158, 9.2, 3655, 27, 43, 222], ['PGA ferro 3', 142, 10.4, 4630, 25, 46, 194], ['PGA ferro 5', 132, 12.1, 5361, 28, 49, 177], ['PGA ferro 7', 120, 16.3, 7097, 29, 50, 157], ['PGA ferro 9', 109, 20.4, 8647, 27, 51, 135], ['PGA wedge', 102, 24.2, 9304, 27, 52, 124],
  ['LPGA driver', 140, 13.2, 2611, 23, 37, 199], ['LPGA ferro 4', 116, 14.3, 4801, 22, 43, 155], ['LPGA ferro 7', 104, 19, 6699, 24, 47, 129], ['LPGA wedge', 86, 25.7, 8403, 21, 48, 98],
];
describe('vol de la bola', () => {
  it.each(T)('%s: s\'assembla a la mitjana mesurada amb radar', (_, mph, angle, efecte, alt, cau, vol) => {
    const v = simula({ v: mph * 0.44704, angle, dx: 1, dz: 0, efecte }); expect(Math.abs(v.vol - vol) / vol).toBeLessThan(0.055); expect(Math.abs(v.alt - alt)).toBeLessThan(5); expect(Math.abs(v.angleCaiguda - cau)).toBeLessThan(8);
  });
  it('sense aire fa la paràbola de manual', () => { const v = simula({ v: 30, angle: 30, dx: 1, dz: 0, efecte: 0 }, { rho: 0 }); expect(v.vol).toBeCloseTo((900 * Math.sin(Math.PI / 3)) / 9.81, 0); });
  it('el vent en contra l\'escurça, a favor l\'allarga, de costat la desvia, i l\'efecte inclinat també', () => {
    const s = { v: 55, angle: 14, dx: 1, dz: 0, efecte: 4000 }, q = simula(s).vol, fi = (v: ReturnType<typeof simula>) => v.p[(v.n - 1) * 4 + 2]!;
    expect(simula(s, { vent: { x: -6, z: 0 } }).vol).toBeLessThan(q - 5); expect(simula(s, { vent: { x: 6, z: 0 } }).vol).toBeGreaterThan(q + 3); expect(fi(simula(s, { vent: { x: 0, z: 5 } }))).toBeGreaterThan(4); expect(fi(simula({ ...s, eix: 8 }))).toBeGreaterThan(4); expect(fi(simula({ ...s, eix: -8 }))).toBeLessThan(-4); expect(Math.abs(fi(simula(s)))).toBeLessThan(1e-6);
  });
  it('no travessa mai el terreny i reposa a sobre, també en pendent', () => {
    const terra = (x: number, z: number) => 2.5 * Math.sin(x / 23) + x * 0.03 + z * 0.02; for (const v of [20, 40, 60]) { const q = simula({ v, angle: 18, dx: 1, dz: 0.3, efecte: 5000 }, { terra }); for (let i = 0; i < q.n; i++) expect(q.p[i * 4 + 1]! - terra(q.p[i * 4]!, q.p[i * 4 + 2]!)).toBeGreaterThan(-0.02); expect(q.durada).toBeLessThan(24); }
  });
  it('un cop marcat acaba exactament on es va marcar, amb qualsevol pal i terreny', () => {
    const terra = (x: number, z: number) => 0.04 * x - 0.02 * z; for (const [d, p] of [[5, 'putter'], [18, 'wedge'], [92, 'wedge'], [140, 'ferro'], [205, 'driver'], [160, null]] as [number, TipusPal | null][]) {
      const b = { x: d * 0.6 + 10, z: d * 0.8 - 4 }, v = reconstrueix({ x: 10, z: -4 }, b, p, { terra }), i = (v.n - 1) * 4; expect(Math.hypot(v.p[i]! - b.x, v.p[i + 2]! - b.z)).toBeLessThan(0.01); expect(v.p[i + 1]).toBeCloseTo(terra(b.x, b.z), 2); if (p === 'putter') expect(v.alt).toBeLessThan(1); else if (d > 60) expect(v.alt).toBeGreaterThan(8);
    }
  });
  it('en pujada cal més velocitat per a la mateixa distància', () => { const f = (k: number) => sortidaPer(140, 1, 0, 'ferro', { terra: (x) => x * k }).v; expect(f(0.08)).toBeGreaterThan(f(0)); expect(f(0)).toBeGreaterThan(f(-0.08)); });
  it('la posició avança seguida i el dibuix conserva els bots', () => {
    const v = reconstrueix({ x: 0, z: 0 }, { x: 180, z: 0 }, 'driver'); let a = -1; for (let t = 0; t <= v.durada; t += 0.05) { const u = avancVol(v, t); expect(u).toBeGreaterThanOrEqual(a - 1e-3); a = u; } expect(avancVol(v, 99)).toBeCloseTo(1, 3); expect(bolaA(v, 0).x).toBeCloseTo(0, 3);
    const l = simplifica(v); expect(l.length).toBeLessThan(190); expect(l[0]).toBe(0); expect(l.at(-1)).toBe(v.n - 1); expect(l.some((i) => Math.abs(i - v.cau) <= 1)).toBe(true);
  });
  it('és ràpid: reconstruir un cop no para la pantalla', () => { const t = performance.now(); for (let i = 0; i < 10; i++) reconstrueix({ x: 0, z: 0 }, { x: 170 + i, z: 20 }, 'ferro'); expect((performance.now() - t) / 10).toBeLessThan(40); });
});
