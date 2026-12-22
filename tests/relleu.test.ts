/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { alcada, desnivell, dinsDe, distanciaAjustada, llegeixRelleu, pendentA, pendentsGreen, perfil, type Graella } from '../src/lib/relleu';
import { avanca, distancia } from '../src/lib/geo';
import coneguts from './alcades-conegudes.json';

const obre = (id: string) => { const b = gunzipSync(readFileSync(`public/relleu/${id}.bin`)); return llegeixRelleu(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
/** Pla inclinat sintètic: puja `pct` cap a `rumb` */
const pla = (pct: number, graus: number, soroll = 0): Graella => {
  const g: Graella = { lat: 41.5, lng: 2, dlat: 1 / 111080, dlng: 1 / (111320 * Math.cos((41.5 * Math.PI) / 180)), nx: 41, ny: 41, z: new Float32Array(41 * 41) };
  let s = 5; const u = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < 41; i++) for (let j = 0; j < 41; j++) g.z[i * 41 + j] = 100 + (pct / 100) * (i * Math.cos((graus * Math.PI) / 180) + j * Math.sin((graus * Math.PI) / 180)) + u() * 2 * soroll;
  return g;
};
describe('relleu amb punts coneguts de l\'ICGC', () => {
  const camps = [...new Set(coneguts.map((c) => c.camp))].map((id) => [id, obre(id)] as const);
  it('l\'alçada dels tees i greens quadra amb el valor directe del model de 50 cm', () => {
    const e = camps.flatMap(([id, r]) => coneguts.filter((c) => c.camp === id).map((c) => Math.abs(alcada(r, c)! - c.z))).sort((a, b) => a - b);
    expect(e.length).toBeGreaterThan(100);
    console.log(`alçada: ${e.length} punts, mediana ${e[e.length >> 1]!.toFixed(2)} m, 95 % per sota de ${e[Math.floor(e.length * 0.95)]!.toFixed(2)} m`);
    expect(e[e.length >> 1]!).toBeLessThan(0.1); expect(e[Math.floor(e.length * 0.95)]!).toBeLessThan(0.5);
  });
  it('el desnivell de tee a green quadra amb el del model de 50 cm i amb un model anterior independent', () => {
    const d: number[] = [], d5: number[] = [];
    for (const [id, r] of camps) for (const t of coneguts.filter((c) => c.camp === id && c.que === 'tee')) {
      const g = coneguts.find((c) => c.camp === id && c.n === t.n && c.que === 'centre'); if (!g) continue;
      const x = desnivell(r, t, g)!; d.push(Math.abs(x - (g.z - t.z))); if (g.z5 !== null && t.z5 !== null) d5.push(Math.abs(x - (g.z5 - t.z5)));
    }
    d.sort((a, b) => a - b); d5.sort((a, b) => a - b);
    console.log(`desnivell: ${d.length} forats, mediana ${d[d.length >> 1]!.toFixed(2)} m, pitjor ${d.at(-1)!.toFixed(2)} m. Contra el model 2009-2018: mediana ${d5[d5.length >> 1]!.toFixed(2)} m, 90 % ${d5[Math.floor(d5.length * 0.9)]!.toFixed(2)} m`);
    expect(d[d.length >> 1]!).toBeLessThan(0.15); expect(d.at(-1)!).toBeLessThan(1); expect(d5[d5.length >> 1]!).toBeLessThan(0.7);
  });
  it('el perfil comença i acaba a les alçades dels extrems', () => { const [, r] = camps[0]!, a = coneguts[0]!, b = coneguts[1]!, p = perfil(r, [a, b]); expect(p[0]!.z).toBeCloseTo(alcada(r, a)!, 5); expect(p.at(-1)!.z).toBeCloseTo(alcada(r, b)!, 5); expect(p.at(-1)!.m).toBeCloseTo(distancia(a, b), 5); });
  it('fora del camp no inventa res', () => { expect(alcada(camps[0]![1], { lat: 40, lng: 1 })).toBeNull(); });
});
describe('pendents', () => {
  it.each([[2, 0], [3.5, 90], [5, 225]])('pla del %s %% que puja cap a %s°', (pct, g) => { const x = pla(pct, g), s = pendentA(x, { lat: x.lat + 20 * x.dlat, lng: x.lng + 20 * x.dlng }, 2)!; expect(s.pct).toBeCloseTo(pct, 1); expect(((s.rumb - g - 180 + 900) % 360) - 180).toBeCloseTo(0, 0); });
  it('amb 2 cm de soroll per cel·la l\'error queda per sota del mig punt', () => { const x = pla(3, 45, 0.02); const e = []; for (let i = 5; i < 36; i += 3) for (let j = 5; j < 36; j += 3) e.push(Math.abs(pendentA(x, { lat: x.lat + i * x.dlat, lng: x.lng + j * x.dlng }, 2)!.pct - 3)); expect(Math.sqrt(e.reduce((a, b) => a + b * b, 0) / e.length)).toBeLessThan(0.5); });
  it('no dibuixa un green que és un talús o massa irregular', () => { expect(pendentsGreen(pla(25, 0), () => true)).toBeNull(); expect(pendentsGreen(pla(2, 0, 0.12), () => true)).toBeNull(); expect(pendentsGreen(pla(2, 0, 0.01), () => true)!.length).toBeGreaterThan(200); });
});
describe('distància ajustada', () => {
  it('pla i sense vent, la mateixa', () => { expect(distanciaAjustada(150, 0, null).total).toBe(150); });
  it('10 m de pujada a 150 m demanen uns 9 m més, i de baixada, els mateixos de menys', () => { const p = distanciaAjustada(150, 10, null).total - 150; expect(p).toBeGreaterThan(8); expect(p).toBeLessThan(10); expect(distanciaAjustada(150, -10, null).total).toBeCloseTo(150 - p, 6); });
  it('16 km/h de cara sumen un 10 %, d\'esquena resten un 5 % i de costat no canvien res', () => { expect(distanciaAjustada(150, 0, { kmh: 16, angle: 0 }).perVent).toBeCloseTo(14.9, 0); expect(distanciaAjustada(150, 0, { kmh: 16, angle: 180 }).perVent).toBeCloseTo(-7.4, 0); expect(distanciaAjustada(150, 0, { kmh: 30, angle: 90 }).perVent).toBeCloseTo(0, 6); });
});
it('dins d\'un contorn', () => { const c = { lat: 41, lng: 2 }, q = [45, 135, 225, 315].map((g) => avanca(c, g, 20)); expect(dinsDe(q, c)).toBe(true); expect(dinsDe(q, avanca(c, 0, 25))).toBe(false); });
