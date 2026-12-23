import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { ossosDe, type Cos } from '../src/avatar/cos';
import { Esquelet } from '../src/avatar/postura';
import { cadena, creaSwing, fase, moment, puntCara, R_BOLA, RUTINA, TEMPO } from '../src/avatar/swing';

/** Totes les complexions i estatures que es poden triar */
const cossos = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([pes, alt]) => { const o = ossosDe({ pes: pes!, alt: alt! }); return { nom: `pes ${pes}, alt ${alt}`, cos: { repos: Object.fromEntries(o.noms.map((n) => [n, new T.Vector3(...o.j[n]!)])) } as unknown as Cos }; });
const R = R_BOLA;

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
      const p0 = w.posa(0).postura.peus; for (const s of S) { const p = w.posa(s), [a, b] = p.postura.mans; expect(a!.punt.clone().sub(p.grip).cross(p.vara).length()).toBeLessThan(1e-6); expect(b!.punt.clone().sub(p.grip).cross(p.vara).length()).toBeLessThan(1e-6); expect(b!.punt.distanceTo(p.grip)).toBeLessThan(3.1); p.postura.peus.forEach((q, i) => { expect(q.x).toBe(p0[i]!.x); expect(q.z).toBe(p0[i]!.z); }); }
      for (const s of S.filter((q) => q <= w.impacte * 0.7)) expect(w.posa(s).postura.peus[0]!.talo).toBe(0);
    });
    it(`${nom}: cap estrebada, ni a dalt, ni a l'impacte, ni al final`, () => {
      const dt = 1 / 480, q = Array.from({ length: Math.floor(w.dura / dt) }, (_, i) => puntCara(w, w.posa(i * dt))), v = q.slice(1).map((p, i) => p.distanceTo(q[i]!) / dt / 10), pic = Math.max(...v); v.slice(1).forEach((x, i) => expect(Math.abs(x - v[i]!)).toBeLessThan(pic * 0.13 + 0.2));
    });
  }
  it('ni el pal ni les mans travessen el cap en tot el swing, i les mans arriben sempre al pal', () => {
    for (const [pes, alt] of [[0, 0], [1, -1], [-1, 1]]) {
      const o = ossosDe({ pes: pes!, alt: alt! }), os = o.noms.map((n) => { const b = new T.Bone(); b.name = n; return b; }), P = (n: string) => new T.Vector3(...o.j[n]!); os.forEach((b, i) => { const q = o.pare[i]!; b.position.copy(P(o.noms[i]!)); if (q >= 0) { b.position.sub(P(o.noms[q]!)); os[q]!.add(b); } }); const g = new T.Group(); g.add(os[0]!);
      const repos = Object.fromEntries(o.noms.map((n) => [n, P(n)])), m = o.ma, cos = { grup: g, ossos: Object.fromEntries(os.map((b) => [b.name, b])), repos, f: { meta: { grip: [{ c: m.c, eix: m.eix }, { c: [-m.c[0], m.c[1], m.c[2]], eix: [-m.eix[0], m.eix[1], m.eix[2]] }] } } } as unknown as Cos, w = creaSwing(cos), e = new Esquelet(cos), c0 = new T.Vector3(0, 19.45, 0.35).sub(repos.cap!);
      for (let s = -RUTINA; s < w.dura; s += 0.01) {
        const p = w.posa(s); e.aplica(p.postura); const k = e.mon('cap'), centre = k.p.clone().add(c0.clone().applyQuaternion(k.q)), a = p.grip, b = a.clone().addScaledVector(p.vara, w.cap.length()), t = Math.max(0, Math.min(1, centre.clone().sub(a).dot(p.vara) / w.cap.length())); expect(a.clone().lerp(b, t).distanceTo(centre), `${pes} ${alt} s=${s.toFixed(2)}`).toBeGreaterThan(4.2);
        ['L', 'R'].forEach((x, i) => { const h = e.mon(`ma.${x}`), G = cos.f.meta.grip[i]!, q = new T.Vector3(...G.c).sub(repos[`ma.${x}`]!).applyQuaternion(h.q).add(h.p); q.sub(p.postura.mans[i]!.punt); const llarg = q.dot(p.vara); expect(Math.abs(llarg), `mà ${x} ${s.toFixed(2)}`).toBeLessThan(0.75); expect(q.addScaledVector(p.vara, -llarg).length(), `mà ${x} ${s.toFixed(2)}`).toBeLessThan(0.45); });
      }
    }
  });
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
