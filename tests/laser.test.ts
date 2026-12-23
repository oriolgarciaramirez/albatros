import { describe, expect, it } from 'vitest';
import { avanca, distancia, rumb } from '../src/lib/geo';
import { ALT_BANDERA, apuntat, diferencia, distanciaOptica, focalCalibrada, FOCAL_SORTIDA, orientacio, pixelsBandera, suavitza } from '../src/lib/laser';

const jo = { lat: 41.5, lng: 2.1 };
/** Una matriu de gir feta per una altra via, per comprovar la de l'app */
const matriu = (a: number, b: number, c: number) => {
  const g = Math.PI / 180, mul = (x: number[][], y: number[][]) => x.map((f) => y[0]!.map((_, j) => f.reduce((s, v, k) => s + v * y[k]![j]!, 0)));
  const [A, B, C] = [a * g, b * g, c * g], Z = [[Math.cos(A), -Math.sin(A), 0], [Math.sin(A), Math.cos(A), 0], [0, 0, 1]], X = [[1, 0, 0], [0, Math.cos(B), -Math.sin(B)], [0, Math.sin(B), Math.cos(B)]], Y = [[Math.cos(C), 0, Math.sin(C)], [0, 1, 0], [-Math.sin(C), 0, Math.cos(C)]];
  return mul(mul(Z, X), Y);
};
describe('làser', () => {
  it('la direcció de la càmera surt de la matriu de gir', () => {
    for (const [a, b, c] of [[0, 90, 0], [30, 80, 5], [250, 100, -12], [359, 60, 20], [120, 45, 0]] as const) {
      const m = matriu(a, b, c), v = [-m[0]![2]!, -m[1]![2]!, -m[2]![2]!], o = orientacio(a, b, c);
      expect(Math.abs(diferencia(o.rumb, (Math.atan2(v[0]!, v[1]!) * 180) / Math.PI))).toBeLessThan(1e-6);
      expect(o.alt).toBeCloseTo((Math.asin(v[2]!) * 180) / Math.PI, 6);
    }
    // Dret i mirant al nord: la càmera mira al nord i a l'horitzó. Inclinat enrere, cap amunt
    expect(diferencia(orientacio(0, 90, 0).rumb, 0)).toBeCloseTo(0, 6); expect(orientacio(0, 90, 0).alt).toBeCloseTo(0, 6); expect(orientacio(0, 100, 0).alt).toBeCloseTo(10, 6);
    expect(diferencia(orientacio(270, 90, 0).rumb, 90)).toBeCloseTo(0, 6);
  });
  it('els rumbs no salten al pas pel nord', () => { expect(diferencia(5, 355)).toBe(10); expect(diferencia(355, 5)).toBe(-10); expect(diferencia(suavitza(358, 4, 0.5), 1)).toBeCloseTo(0, 9); });
  it('el calibratge recupera la focal a partir de la inclinació', () => {
    for (const f of [0.62, 0.75, 0.9]) { const p = 0.3, d = (2 * Math.atan(p / f) * 180) / Math.PI; expect(focalCalibrada(p, 3, 3 + d)).toBeCloseTo(f, 9); expect(focalCalibrada(p, 3 + d, 3)).toBeCloseTo(f, 9); }
    expect(focalCalibrada(0.3, 0, 3)).toBeNull(); expect(focalCalibrada(0.3, 0, 100)).toBeNull();
  });
  it('mesura una bandera a distàncies conegudes, centrada o no', () => {
    const f = 0.72, H = 3840;
    for (const m of [30, 85, 150, 230]) for (const el of [0, 0.05, -0.12]) {
      // Peu i cap de la bandera vistos des de la càmera, projectats a la imatge
      const baix = Math.tan(el) * f * H, dalt = Math.tan(el + Math.atan(ALT_BANDERA / m)) * f * H, o = distanciaOptica(ALT_BANDERA, dalt, baix, H, { f, error: 0.015 })!;
      expect(o.metres).toBeCloseTo(m, 4); expect(o.error / m).toBeLessThan(0.08);
    }
    // Un píxel i mig de badada mai no supera el marge que s'ensenya
    const px = pixelsBandera(150, ALT_BANDERA, H, f); const o = distanciaOptica(ALT_BANDERA, px + 1.5, 0, H, { f, error: 0.015 })!; expect(Math.abs(o.metres - 150)).toBeLessThan(o.error);
    expect(distanciaOptica(ALT_BANDERA, 3, 0, H, FOCAL_SORTIDA)).toBeNull();
  });
  it('en apuntar, dona on comença i on acaba cada obstacle i el green', () => {
    const quadrat = (graus: number, metres: number, costat: number) => { const c = avanca(jo, graus, metres); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => avanca(avanca(c, graus, (y! * costat) / 2), graus + 90, (x! * costat) / 2)); };
    const cs = [{ t: 'g' as const, p: quadrat(70, 150, 24) }, { t: 'b' as const, p: quadrat(70, 120, 10) }, { t: 'a' as const, p: quadrat(110, 80, 20) }];
    const l = apuntat(jo, 70, cs, 0); expect(l.map((x) => x.t)).toEqual(['b', 'g']);
    expect(l[0]!.des).toBeCloseTo(115, 0); expect(l[0]!.fins).toBeCloseTo(125, 0); expect(l[1]!.des).toBeCloseTo(138, 0); expect(l[1]!.fins).toBeCloseTo(162, 0);
    expect(apuntat(jo, 110, cs).map((x) => x.t)).toEqual(['a']); expect(apuntat(jo, 250, cs)).toEqual([]);
    // Des de dins del green, comença a zero
    const g = apuntat(avanca(jo, 70, 150), 70, cs, 0); expect(g.find((x) => x.t === 'g')!.des).toBe(0);
    expect(distancia(jo, avanca(jo, 70, 150))).toBeCloseTo(150, 1); expect(rumb(jo, avanca(jo, 70, 150))).toBeCloseTo(70, 1);
  });
});
