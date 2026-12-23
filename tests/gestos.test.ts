import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { creaNavega, creaOrbita } from '../src/lib/camera3d';

beforeAll(() => { (globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: false }); });
const W = 390, H = 520;
/** Un element de mentida que rep dits amb el temps que se li diu */
function pantalla() {
  const f: Record<string, (e: unknown) => void> = {}; let t = 0; const el = { clientWidth: W, clientHeight: H, getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: () => {}, addEventListener: (n: string, g: (e: unknown) => void) => { f[n] = g; }, removeEventListener: (n: string) => { delete f[n]; } } as unknown as HTMLElement;
  const e = (n: string, id: number, x: number, y: number) => f[n]!({ pointerId: id, clientX: x, clientY: y, timeStamp: t, pointerType: 'touch', button: 0, type: n, preventDefault: () => {} });
  return { el, passa: (ms: number) => { t += ms; }, baixa: (id: number, x: number, y: number) => e('pointerdown', id, x, y), mou: (id: number, x: number, y: number) => e('pointermove', id, x, y), puja: (id: number, x: number, y: number) => e('pointerup', id, x, y), cancela: (id: number, x: number, y: number) => e('pointercancel', id, x, y) };
}
const TERRA = new Plane(new Vector3(0, 1, 0), 0);
function mapa() {
  const c = new PerspectiveCamera(46, W / H, 0.6, 9000), p = pantalla(); c.position.set(60, 90, 120); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  const n = creaNavega(c, p.el, { alt: () => 0, min: 9, max: 1000, dins: (q) => q, desperta: () => {} }); n.agafa(new Vector3(0, 0, 0));
  const corre = (s: number) => { for (let i = 0; i < s * 60; i++) n.pas(1 / 60); }, sota = (x: number, y: number) => { c.updateMatrixWorld(); const r = new Raycaster(); r.setFromCamera(new Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), c); return r.ray.intersectPlane(TERRA, new Vector3())!; }; corre(0.02); return { c, p, n, corre, sota };
}
describe('navegar pel mapa 3D', () => {
  it('amb un dit, el terreny queda enganxat sota el dit', () => {
    const { p, corre, sota } = mapa(); p.baixa(1, 200, 300); p.passa(16); p.mou(1, 207, 304); const a = sota(207, 304); for (let i = 1; i <= 20; i++) { p.passa(16); p.mou(1, 207 - i * 5, 304 + i * 4); } corre(0.6); expect(sota(107, 384).distanceTo(a)).toBeLessThan(1.2);
  });
  it('amb dos dits, amplia i gira alhora al voltant dels dits', () => {
    const { p, n, corre, sota } = mapa(), d0 = n.estat().dist, az0 = n.estat().az; const q = (k: number, a: number, id: number): [number, number] => { const s = id === 1 ? -1 : 1; return [200 + s * Math.cos(a) * 60 * k, 300 + s * Math.sin(a) * 60 * k]; };
    p.baixa(1, ...q(1, 0, 1)); p.baixa(2, ...q(1, 0, 2)); let A = new Vector3(), B = new Vector3();
    for (let i = 1; i <= 40; i++) { p.passa(16); for (const id of [1, 2]) p.mou(id, ...q(1 + i * 0.02, i * 0.02, id)); if (i === 22) { corre(0.6); A = sota(...q(1 + i * 0.02, i * 0.02, 1)); B = sota(...q(1 + i * 0.02, i * 0.02, 2)); } } corre(0.6);
    expect(n.estat().dist).toBeLessThan(d0 * 0.75); expect(Math.abs(n.estat().az - az0)).toBeGreaterThan(0.5); expect(sota(...q(1.8, 0.8, 1)).distanceTo(A)).toBeLessThan(9); expect(sota(...q(1.8, 0.8, 2)).distanceTo(B)).toBeLessThan(9);
  });
  it('dos dits en paral·lel inclinen, sense ampliar ni girar', () => {
    const { p, n, corre } = mapa(), e0 = n.estat(); p.baixa(1, 140, 300); p.baixa(2, 250, 305); for (let i = 1; i <= 20; i++) { p.passa(16); p.mou(1, 140, 300 - i * 5); p.mou(2, 250, 305 - i * 5); } corre(0.6); const e = n.estat(); expect(e.incl).toBeGreaterThan(e0.incl + 0.3); expect(e.dist).toBeCloseTo(e0.dist, 0); expect(e.az).toBeCloseTo(e0.az, 2);
  });
  it('un moviment ràpid de dos dits també inclina, encara que els avisos arribin dit per dit', () => {
    const { p, n, corre } = mapa(), e0 = n.estat(); p.baixa(1, 140, 320); p.baixa(2, 250, 320); for (let i = 1; i <= 7; i++) { p.passa(16); p.mou(1, 140, 320 - i * 18); p.mou(2, 250, 320 - i * 18); } corre(0.6); const e = n.estat(); expect(Math.abs(e.incl - e0.incl)).toBeGreaterThan(0.15); expect(e.dist).toBeCloseTo(e0.dist, 5); expect(e.az).toBeCloseTo(e0.az, 5);
  });
  it('amb un dit quiet i l\'altre que s\'allunya, amplia', () => { const { p, n, corre } = mapa(), d = n.estat().dist; p.baixa(1, 140, 300); p.baixa(2, 220, 300); for (let i = 1; i <= 14; i++) { p.passa(16); p.mou(2, 220 + i * 8, 300); } corre(0.6); expect(n.estat().dist).toBeLessThan(d * 0.75); });
  it('un pinçament petit no gira el mapa sense voler', () => { const { p, n, corre } = mapa(), a = n.estat().az; p.baixa(1, 140, 300); p.baixa(2, 250, 300); for (let i = 1; i <= 15; i++) { p.passa(16); p.mou(1, 140 - i * 2, 300 - i * 0.3); p.mou(2, 250 + i * 2, 300 + i * 0.3); } corre(0.5); expect(n.estat().az).toBeCloseTo(a, 5); });
  it('en deixar anar continua i frena sol; si el dit s\'atura abans, no patina', () => {
    const llisca = (espera: number) => { const { p, n, corre } = mapa(); p.baixa(1, 200, 300); for (let i = 1; i <= 12; i++) { p.passa(16); p.mou(1, 200 - i * 9, 300); } corre(0.2); const a = n.estat().x; p.passa(espera); p.puja(1, 92, 300); let ultim = a, v = Infinity; for (let i = 0; i < 90; i++) { n.pas(1 / 60); const x = n.estat().x, q = Math.abs(x - ultim); if (i > 6) expect(q).toBeLessThanOrEqual(v + 1e-3); if (i > 5) v = q; ultim = x; } corre(1.5); expect(n.pas(1 / 60)).toBe(false); return Math.abs(n.estat().x - a); }; expect(llisca(8)).toBeGreaterThan(4); expect(llisca(300)).toBeLessThan(1);
  });
  it('treure un dit a mig pinçament no fa cap salt', () => { const { p, n, corre } = mapa(); p.baixa(1, 140, 300); p.baixa(2, 250, 300); for (let i = 1; i <= 12; i++) { p.passa(16); p.mou(1, 140 - i * 4, 300); p.mou(2, 250 + i * 4, 300); } p.passa(200); corre(0.4); const e0 = n.estat(); p.puja(2, 298, 300); p.passa(20); p.mou(1, 91, 301); p.passa(20); p.mou(1, 90, 301); n.pas(1 / 60); const e = n.estat(); expect(Math.hypot(e.x - e0.x, e.z - e0.z)).toBeLessThan(0.5); });
  it('dos tocs amplien sobre el punt tocat', () => { const { p, n, corre, sota } = mapa(), d = n.estat().dist, a = sota(260, 200); for (let i = 0; i < 2; i++) { p.baixa(1, 260, 200); p.passa(60); p.puja(1, 260, 200); p.passa(90); } corre(1.2); expect(n.estat().dist).toBeCloseTo(d / 2, 0); expect(sota(260, 200).distanceTo(a)).toBeLessThan(1); });
  it('mai no va més enllà dels límits ni per sota del terreny', () => { const { p, n, c, corre } = mapa(); for (let k = 0; k < 12; k++) { p.baixa(1, 190, 260); p.baixa(2, 210, 260); for (let i = 1; i <= 10; i++) { p.passa(16); p.mou(1, 190 - i * 15, 260); p.mou(2, 210 + i * 15, 260); } p.puja(1, 40, 260); p.puja(2, 360, 260); p.passa(500); corre(0.6); } expect(n.estat().dist).toBeGreaterThanOrEqual(8.9); expect(c.position.y).toBeGreaterThan(1.5); });
});
describe('voltar un objecte', () => {
  const objecte = () => { const c = new PerspectiveCamera(26, W / H, 1, 200), p = pantalla(); let tocs = 0; const o = creaOrbita(c, p.el, { elMin: -0.1, elMax: 1, min: 14, max: 46, desperta: () => {}, toc: () => tocs++ }); o.posa({ centre: new Vector3(0, 7, 0), az: 0.3, el: 0.2, dist: 30 }); return { c, p, o, tocs: () => tocs, corre: (s: number) => { for (let i = 0; i < s * 60; i++) o.pas(1 / 60); } }; };
  it('gira amb el dit, continua en deixar-lo i s\'atura', () => { const { p, o, corre } = objecte(); p.baixa(1, 200, 200); for (let i = 1; i <= 10; i++) { p.passa(16); p.mou(1, 200 + i * 10, 200); o.pas(1 / 60); } const a = o.vista().az; expect(a).toBeLessThan(-0.2); p.puja(1, 300, 200); corre(0.3); expect(o.vista().az).toBeLessThan(a - 0.2); corre(4); expect(o.pas(1 / 60)).toBe(false); });
  it('als límits cedeix una mica i torna sol', () => { const { p, o, corre } = objecte(); p.baixa(1, 200, 100); for (let i = 1; i <= 30; i++) { p.passa(16); p.mou(1, 200, 100 + i * 14); o.pas(1 / 60); } const e = o.vista().el; expect(e).toBeGreaterThan(1); expect(e).toBeLessThan(1.23); p.passa(200); p.puja(1, 200, 520); corre(1.5); expect(o.vista().el).toBeCloseTo(1, 2); });
  it('un toc tria i un arrossegament no', () => { const { p, tocs } = objecte(); p.baixa(1, 200, 200); p.passa(50); p.mou(1, 203, 202); p.puja(1, 203, 202); expect(tocs()).toBe(1); p.passa(800); p.baixa(1, 200, 200); for (let i = 1; i < 5; i++) { p.passa(16); p.mou(1, 200 + i * 8, 200); } p.puja(1, 232, 200); expect(tocs()).toBe(1); });
  it('va igual a 60 que a 120 imatges per segon', () => { const fi = (hz: number) => { const { p, o } = objecte(); p.baixa(1, 200, 200); for (let i = 1; i <= 8; i++) { p.passa(16); p.mou(1, 200 + i * 10, 200); } p.puja(1, 280, 200); for (let i = 0; i < 3 * hz; i++) o.pas(1 / hz); return o.vista().az; }; expect(Math.abs(fi(60) - fi(120))).toBeLessThan(0.06); });
});
