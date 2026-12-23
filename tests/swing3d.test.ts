import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import type { Cos } from '../src/avatar/cos';
import { cadena, creaSwing, fase, moment, puntCara, RUTINA, TEMPO } from '../src/avatar/swing';

/** Els cossos de debò, amb els ossos en repòs */
const cossos = ['h', 'd'].flatMap((s) => { const b = gunzipSync(readFileSync(`public/avatar/v4/${s}.bin`)), n = b.readUInt32LE(0), cap = JSON.parse(b.subarray(4, 4 + n).toString()) as { ossos: string[]; meta: { j: [number, number, number][] }[] }; return [0, 2].map((m) => ({ nom: `${s}${m}`, cos: { repos: Object.fromEntries(cap.ossos.map((o, i) => [o, new T.Vector3(...cap.meta[m]!.j[i]!)])) } as unknown as Cos })); });
const R = 0.2135;

describe('swing', () => {
  for (const { nom, cos } of cossos) {
    const w = creaSwing(cos), S = Array.from({ length: Math.ceil((RUTINA + w.dura + 0.4) * 240) }, (_, i) => -RUTINA + i / 240);
    it(`${nom}: la cara arriba a la bola en l'instant de l'impacte i el pal no entra a terra`, () => {
      const d = puntCara(w, w.posa(w.impacte)).sub(w.bola); expect(Math.abs(d.x + R)).toBeLessThan(0.02); expect(Math.hypot(d.y, d.z)).toBeLessThan(0.1);
      for (const s of S) { const p = w.posa(s); expect(p.grip.y + p.vara.y * -w.cap.y).toBeGreaterThan(-0.05); }
      // Abans de l'impacte la cara no l'ha tocada mai
      for (const s of S.filter((q) => q > 0.05 && q < w.impacte - 0.02)) expect(puntCara(w, w.posa(s)).distanceTo(w.bola)).toBeGreaterThan(R);
    });
    it(`${nom}: les dues mans són sempre al grip i els peus no patinen`, () => {
      const p0 = w.posa(0).postura.peus; for (const s of S) { const p = w.posa(s), [a, b] = p.postura.mans; expect(a!.punt.clone().sub(p.grip).cross(p.vara).length()).toBeLessThan(1e-6); expect(b!.punt.clone().sub(p.grip).cross(p.vara).length()).toBeLessThan(1e-6); expect(b!.punt.distanceTo(p.grip)).toBeLessThan(2.6); p.postura.peus.forEach((q, i) => { expect(q.x).toBe(p0[i]!.x); expect(q.z).toBe(p0[i]!.z); }); }
      for (const s of S.filter((q) => q <= w.impacte * 0.7)) expect(w.posa(s).postura.peus[0]!.talo).toBe(0);
    });
    it(`${nom}: cap estrebada, ni a dalt, ni a l'impacte, ni al final`, () => {
      const dt = 1 / 480, q = Array.from({ length: Math.floor(w.dura / dt) }, (_, i) => puntCara(w, w.posa(i * dt))), v = q.slice(1).map((p, i) => p.distanceTo(q[i]!) / dt / 10), pic = Math.max(...v); v.slice(1).forEach((x, i) => expect(Math.abs(x - v[i]!)).toBeLessThan(pic * 0.13 + 0.2));
    });
  }
  it('la baixada va per ordre: malucs, pit, braços i pal, i el pal arriba a la bola al màxim', () => {
    for (const { nom: c, cos } of cossos) {
      const w = creaSwing(cos), dt = 1 / 480, i0 = Math.round(TEMPO.pujada / dt), n = Math.round((w.impacte + 0.03) / dt), S = Array.from({ length: n }, (_, i) => cadena(w, i * dt)), pic = (f: (a: (typeof S)[0], b: (typeof S)[0]) => number) => { let m = 0, k = 0; for (let i = i0; i < n - 1; i++) { const v = Math.abs(f(S[i]!, S[i + 1]!)); if (v > m) { m = v; k = i; } } return { quan: k * dt - w.impacte, v: m / dt }; };
      const maluc = pic((a, b) => b.maluc - a.maluc), pit = pic((a, b) => b.pit - a.pit), braç = pic((a, b) => b.braç - a.braç), pal = pic((a, b) => a.cara.distanceTo(b.cara) / 10);
      expect(maluc.quan, c).toBeLessThan(pit.quan); expect(pit.quan, c).toBeLessThan(braç.quan); expect(Math.abs(pal.quan), c).toBeLessThan(0.015); expect(pal.v).toBeGreaterThan(33); expect(pal.v).toBeLessThan(50);
      const x = Math.max(...S.map((q) => q.xFactor)); expect(x, c).toBeGreaterThan(38); expect(x, c).toBeLessThan(62);
    }
  });
  it('les fases surten en ordre i l\'impacte cau a la seva fase', () => {
    const l: string[] = []; for (let s = -RUTINA; s < 2.4; s += 0.002) { const f = fase(s); if (l.at(-1) !== f) l.push(f); } expect(l).toEqual(['rutina', 'colocat', 'sortida', 'pujada', 'dalt', 'transicio', 'baixada', 'impacte', 'acompanya', 'final']);
    expect(fase(TEMPO.pujada + TEMPO.baixada)).toBe('impacte'); expect(moment(99)).toBe(3);
  });
});
