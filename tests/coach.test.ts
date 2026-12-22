import { describe, expect, it } from 'vitest';
import { analitza, fases, type Fotograma } from '../src/lib/swing';
import { plaSetmanal, setmana, escalfament } from '../src/lib/pla';
import { historial, jocs, puntua } from '../src/lib/jocs';
import type { Analisi } from '../src/lib/partida';
import cara from './swing-cara.json';
import darrere from './swing-darrere.json';

// Punts del cos que MediaPipe va donar, dins de l'app, amb un vídeo fet amb l'avatar animat. Del vídeo se'n sap la veritat:
// inici 0,90 s, dalt 1,74 s, impacte 2,01 s, tronc 26°, colze 110°
const obre = (d: unknown[]): Fotograma[] => (d as [number, ...([number, number, number] | 0)[]][]).map(([t, ...p]) => ({ t, p: p.map((x) => x || [0, 0, 0]) as Fotograma['p'] }));
describe('swing amb veritat coneguda', () => {
  it.each([['de cara', cara], ['des de darrere', darrere]] as const)('troba les fases %s', (_, d) => { const f = fases(obre(d))!; expect(Math.abs(f.dalt - 1.74)).toBeLessThan(0.04); expect(Math.abs(f.impacte - 2.01)).toBeLessThan(0.03); expect(Math.abs(f.inici - 0.9)).toBeLessThan(0.13); });
  it('de cara: tempo, braç i res que no es pugui saber', () => { const a = analitza(obre(cara), 'cara', { fps: 60, alcadaCm: 176 })!, o = Object.fromEntries(a.obs.map((x) => [x.id, x])); expect(parseFloat(o.tempo!.valor.replace(',', '.'))).toBeGreaterThan(2.5); expect(parseFloat(o.tempo!.valor.replace(',', '.'))).toBeLessThan(3.6); expect(Math.abs(parseInt(o.brac!.valor) - 110)).toBeLessThanOrEqual(10); expect(o.malucs!.confianca).toBe('baixa'); expect(o.rotacio!.estat).toBe('info'); });
  it('des de darrere: la inclinació del tronc', () => { const o = analitza(obre(darrere), 'darrere', { fps: 60 })!.obs.find((x) => x.id === 'postura')!; expect(Math.abs(Number(o.valor.match(/\d+/)![0]) - 26)).toBeLessThanOrEqual(5); });
  it('algú quiet no és un swing', () => { const f = obre(cara).slice(0, 20); expect(fases(Array.from({ length: 60 }, (_, i) => ({ ...f[0]!, t: i / 30 })))).toBeNull(); expect(analitza(f, 'cara')).toBeNull(); });
  it('si les mans no es veuen prou, l\'apartat queda sense mesurar', () => { const a = analitza(obre(cara).map((f) => ({ ...f, p: f.p.map((q, i) => (i === 13 || i === 27 ? [q[0], q[1], 0.2] : q)) as Fotograma['p'] })), 'cara')!; expect(a.obs.some((o) => o.id === 'brac' || o.id === 'peus')).toBe(false); expect(a.noMesurat.length).toBeGreaterThan(0); });
});
describe('pla setmanal', () => {
  const an = (p: [number, number, number, number], forats = 54): Analisi => ({ forats, total: 0, carrer: null, perdues: (['arribar', 'curt', 'putts', 'penalitats'] as const).map((area, i) => ({ area, cops: p[i]! })) });
  it('dona més temps a on es perden més cops i quadra els minuts', () => { const p = plaSetmanal(an([2, 1, 8, 0]), { dies: 3, minuts: 60 }, '2026-52'); expect(p.ambDades).toBe(true); expect(p.pesos[0]!.area).toBe('putts'); expect(p.sessions).toHaveLength(3); for (const s of p.sessions) { expect(s.blocs.reduce((a, b) => a + b.minuts, 0)).toBe(60); expect(new Set(s.blocs.map((b) => b.area)).size).toBe(3); } const m = (a: string) => p.sessions.flatMap((s) => s.blocs).filter((b) => b.area === a).reduce((x, b) => x + b.minuts, 0); expect(m('putts')).toBeGreaterThan(m('curt')); expect(m('putts')).toBeGreaterThan(m('penalitats')); });
  it('sense dades ho diu i és equilibrat', () => { const p = plaSetmanal(an([0, 0, 0, 0], 4), { dies: 2, minuts: 30 }, '2026-52'); expect(p.ambDades).toBe(false); expect(p.pesos.reduce((a, x) => a + x.pct, 0)).toBeCloseTo(1); });
  it('canvia cada setmana i no cada dia', () => { const a = an([3, 3, 3, 1]); expect(plaSetmanal(a, { dies: 2, minuts: 45 }, '2026-51')).not.toEqual(plaSetmanal(a, { dies: 2, minuts: 45 }, '2026-52')); expect(setmana(new Date('2026-12-21T10:00'))).toBe(setmana(new Date('2026-12-27T10:00'))); expect(setmana(new Date('2027-01-01T10:00'))).toBe('2026-53'); });
  it('l\'escalfament dura el que diu', () => { for (const m of [10, 20, 30] as const) { const s = escalfament(m).reduce((a, p) => a + p.seg, 0) / 60; expect(s).toBeGreaterThan(m * 0.7); expect(s).toBeLessThanOrEqual(m + 0.5); } });
});
describe('jocs', () => {
  it('la puntuació màxima és la que s\'anuncia', () => { for (const j of jocs()) { if (j.id === 'par18') { expect(puntua(j, j.tirades.map(() => 2))).toBe(18); continue; } const m = Math.max(...j.opcions.map((o) => o.v)); expect(puntua(j, j.tirades.map(() => m))).toBe(j.maxim); } });
  it('al Par 18 el millor és el més baix', () => { const j = jocs().find((x) => x.id === 'par18')!, p = (punts: number, d: string) => ({ id: d, joc: 'par18', quan: d, punts }); expect(historial(j, [p(22, '1'), p(19, '2'), p(25, '3')])).toMatchObject({ millor: 19, mitjana: 22 }); });
});
