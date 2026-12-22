import { describe, expect, it } from 'vitest';
import type { Cop, Pal, Punt } from '../src/tipus';
import { contornEllipse, dadesPal, desviacio, ellipse, escala, filtraGps, layups, triaCops } from '../src/lib/cops';
import { avanca, distancia, rumb } from '../src/lib/geo';
import { ronda } from './ajuda';

const T: Punt = { lat: 41.24, lng: 1.79 };
const cop = (m: number, o: Partial<Cop> = {}, graus = 0): Cop => ({ id: Math.random().toString(36), numeroForat: 1, palId: 'x', inici: T, final: avanca(T, graus, m), metres: m, precisio: 4, quan: '', ...o });

describe('distàncies amb punts coneguts', () => {
  // Vèrtexs calculats amb la fórmula geodèsica de Karney sobre l'el·lipsoide GRS80 (pyproj.Geod), no amb el codi de l'app
  const G: [Punt, Punt, number][] = [
    [{ lat: 41.24, lng: 1.79 }, { lat: 41.2418, lng: 1.79 }, 199.905],
    [{ lat: 41.24, lng: 1.79 }, { lat: 41.24, lng: 1.7925 }, 209.573],
    [{ lat: 41.24, lng: 1.79 }, { lat: 41.241, lng: 1.7912 }, 149.844],
    [{ lat: 42.38, lng: 2.0 }, { lat: 42.3815, lng: 2.0031 }, 304.862],
  ];
  it.each(G)('error per sota d\'1 cm (%o)', (a, b, m) => { expect(Math.abs(distancia(a, b) - m)).toBeLessThan(0.01); });
  it('avançar i tornar a mesurar dona el mateix', () => {
    for (const g of [0, 45, 133, 270]) { const p = avanca(T, g, 187); expect(distancia(T, p)).toBeCloseTo(187, 3); expect(rumb(T, p)).toBeCloseTo(g, 2); }
  });
});
describe('GPS', () => {
  const l = (n: number, e: number, precisio: number, quan: number) => ({ ...avanca(avanca(T, 0, n), 90, e), precisio, quan });
  it('quiet: fa la mitjana i no promet més precisió de la que hi ha', () => {
    let p = filtraGps(null, l(0, 0, 5, 0));
    const err = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]];
    err.forEach(([n, e], i) => { p = filtraGps(p, l(n!, e!, 5, (i + 1) * 1000)); });
    expect(p.quiet).toBe(true); expect(p.lectures).toBe(9); expect(distancia(p, T)).toBeLessThan(0.4); expect(p.precisio).toBeCloseTo(5);
  });
  it('en caminar torna a començar', () => { let p = filtraGps(null, l(0, 0, 5, 0)); p = filtraGps(p, l(0.5, 0, 5, 1000)); p = filtraGps(p, l(12, 0, 5, 2000)); expect(p.lectures).toBe(1); expect(distancia(p, l(12, 0, 5, 0))).toBeLessThan(0.01); });
  it('caminant a poc a poc no es queda enrere més de 4 m', () => { let p = filtraGps(null, l(0, 0, 6, 0)); for (let i = 1; i <= 60; i++) p = filtraGps(p, l(i * 1.2, 0, 6, i * 1000)); expect(distancia(p, l(72, 0, 6, 0))).toBeLessThan(4); });
  it('una lectura dolenta no espatlla la mitjana', () => { let p = filtraGps(null, l(0, 0, 4, 0)); for (let i = 1; i < 5; i++) p = filtraGps(p, l(0, 0, 4, i * 1000)); p = filtraGps(p, l(6, 0, 30, 6000)); expect(distancia(p, T)).toBeLessThan(0.1); });
});
describe('cops', () => {
  it('descarta el GPS dolent, el que ha tret l\'usuari i el que és fora de sèrie', () => {
    const t = triaCops([140, 142, 138, 141, 139, 60].map((m) => cop(m)).concat([cop(140, { precisio: 22 }), cop(150, { noCompta: true }), cop(2)]));
    expect(t.map((x) => x.descart)).toEqual([null, null, null, null, null, 'fora_de_serie', 'precisio', 'a_ma', 'impossible']);
  });
  it('el làser mana i no depèn de la precisió del GPS', () => { const t = triaCops([cop(140, { precisio: 30, metresLaser: 147 })]); expect(t[0]).toMatchObject({ metres: 147, descart: null }); });
  it('desviació: dreta positiva', () => { const o = avanca(T, 0, 200); const d = desviacio(cop(150, {}, 10), o); expect(d.costat).toBeCloseTo(150 * Math.sin(Math.PI / 18), 0); expect(d.llarg).toBeCloseTo(150 * Math.cos(Math.PI / 18), 0); expect(desviacio(cop(150, {}, 350), o).costat).toBeLessThan(0); });
  it('l\'el·lipse recull uns tres de cada quatre cops normals', () => {
    let s = 7; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    const p = Array.from({ length: 4000 }, () => { const a = n(), b = n(); return { llarg: 150 + 9 * a, costat: 3 + 4 * a + 6 * b }; }), e = ellipse(p)!;
    const dins = p.filter((q) => { const x = q.llarg - e.llarg, y = q.costat - e.costat, c = Math.cos(e.angle), k = Math.sin(e.angle); return ((x * c + y * k) / e.a) ** 2 + ((-x * k + y * c) / e.b) ** 2 <= 1; }).length;
    expect(dins / 4000).toBeGreaterThan(0.72); expect(dins / 4000).toBeLessThan(0.78);
    const c = contornEllipse(e, T, avanca(T, 0, 200)); expect(Math.max(...c.map((q) => distancia(T, q)))).toBeLessThan(150 + e.a + 5);
  });
  it('amb pocs cops no hi ha el·lipse', () => { expect(ellipse(Array(7).fill({ llarg: 1, costat: 1 }))).toBeNull(); });
  it('buits i solapaments', () => {
    const pal = (id: string, d: number | null): Pal => ({ id, ordre: 0, tipus: 'ferro', nom: id, marca: '', model: '', loft: null, vara: '', flexibilitat: '', any: null, distanciaDeclarada: d, actiu: true, notes: '' });
    const e = escala([pal('a', 180), pal('b', 150), pal('c', 146), pal('d', 135), pal('e', null)], []);
    expect(e.salts.map((s) => s.tipus)).toEqual(['buit', 'solapament', 'be']); expect(e.sense.map((p) => p.id)).toEqual(['e']);
  });
  it('dades d\'un pal: típica, màxima i sense dades', () => {
    const r = { ...ronda(), cops: [140, 142, 138, 141, 155].map((m) => cop(m)) };
    const d = dadesPal([r], { id: 'x', tipus: 'ferro' }); expect(d.tipica).toBeCloseTo(141, 5); expect(d.max).toBeCloseTo(155, 5);
    expect(dadesPal([], { id: 'x', tipus: 'ferro' })).toMatchObject({ tipica: null, max: null, ellipse: null });
  });
  it('layups sobre la línia', () => { const g = avanca(T, 30, 420), l = layups(T, g); expect(l.map((x) => Math.round(x.metres))).toEqual([270, 320, 370]); expect(distancia(l[0]!.punt, g)).toBeCloseTo(150, 0); });
});
