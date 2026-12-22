import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cerca, cobertura, loftDe, numeroPal, troba, type Cataleg } from '../src/lib/cataleg';
import { TIPUS_PAL } from '../src/lib/pals';

const c = JSON.parse(readFileSync('public/cataleg.json', 'utf8')) as Cataleg;
describe('fitxer del catàleg', () => {
  it('cada model té font oficial, data i dades possibles', () => {
    const OFICIALS = ['titleist.com', 'ping.com', 'taylormadegolf.com', 'callawaygolf.com', 'cobragolf.com', 'dunlopsports.com', 'footjoy.com'];
    for (const m of [...c.pals, ...c.material]) { const h = new URL(m.font); expect(h.protocol, m.nom).toBe('https:'); expect(OFICIALS.some((o) => h.hostname === o || h.hostname.endsWith('.' + o)), m.font).toBe(true); expect(m.verificat).toMatch(/^\d{4}-\d\d-\d\d$/); expect(m.verificat <= c.data).toBe(true); }
    for (const m of c.pals) { expect(TIPUS_PAL).toContain(m.tipus); if (m.any) expect(m.any).toBeGreaterThan(2000); const l = Object.values(m.lofts ?? {}); for (const x of l) { expect(x).toBeGreaterThan(6); expect(x).toBeLessThan(65); } const seguits = Array.isArray(m.lofts) ? l : ['2', '3', '4', '5', '6', '7', '8', '9', 'PW', 'GW', '52', '56'].flatMap((k) => (m.lofts as Record<string, number> | undefined)?.[k] ?? []); expect(seguits).toHaveLength(l.length); expect(seguits, m.nom).toEqual([...seguits].sort((a, b) => a - b)); }
    expect(new Set(c.pals.map((m) => `${m.marca}|${m.nom}|${m.tipus}`)).size).toBe(c.pals.length);
    for (const m of c.pals) expect(c.marques.pals, m.marca).toContain(m.marca);
    for (const m of c.material) expect(c.marques[m.categoria]).toContain(m.marca);
  });
});
describe('cercador', () => {
  it('troba sense punts, accents ni majúscules', () => { expect(cerca(c.pals, 'p790')[0]!.nom).toBe('P·790'); expect(cerca(c.pals, 'P 790')[0]!.nom).toBe('P·790'); expect(cerca(c.pals, 'titleist t1').map((m) => m.nom)).toEqual(['T100', 'T150']); expect(cerca(c.pals, 'max ping')[0]!.nom).toBe('G440 MAX'); expect(cerca(c.pals, 'zzz')).toEqual([]); expect(cerca(c.pals, '')).toHaveLength(c.pals.length); });
  it('el loft surt del número del pal', () => { const t = c.pals.find((m) => m.nom === 'T150')!; expect(loftDe(t, 'Ferro 7')).toBe(32); expect(loftDe(t, 'Pitching wedge')).toBe(44); expect(loftDe(t, 'Gap wedge')).toBe(48); expect(loftDe(t, 'Ferro 2')).toBeNull(); expect(loftDe(c.pals.find((m) => m.nom === 'GTS2')!, 'Driver')).toBeNull(); expect(loftDe(c.pals.find((m) => m.nom === '620 MB')!, 'Ferro 7')).toBeNull(); });
  it('número del pal', () => { expect(numeroPal('Híbrid 4')).toBe('4'); expect(numeroPal('Wedge 56°')).toBe('56'); expect(numeroPal('Putter')).toBeNull(); });
  it('reconeix el model escrit a mà', () => { expect(troba(c, { marca: 'titleist ', model: 't150', tipus: 'ferro' })?.any).toBe(2025); expect(troba(c, { marca: '', model: '', tipus: 'ferro' })).toBeUndefined(); expect(cobertura(c).reduce((s, m) => s + m.n, 0)).toBe(c.pals.length + c.material.length); });
});
