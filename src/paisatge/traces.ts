import * as T from 'three';
import type { Punt, TipusPal } from '../tipus';
import { pla } from '../lib/geo';
import { bolaA, reconstrueix, simplifica, simula, sortidaPer, type Vol } from '../lib/vol';
import type { EscenaForat } from './forat';

const LLIMA = '#d7f56c', lim = (v: number) => Math.max(0, Math.min(1, v));
export type Tram = { v: Vol; /** Marcat per l'usuari (línia plena) o només previst (línia de punts) */ previst: boolean };
const local = (e: EscenaForat, p: Punt) => { const q = pla(e.linia[0]!, p); return { x: q.e, z: -q.n }; }, medi = (e: EscenaForat) => { const terra = (x: number, z: number) => e.altCam({ x, z }) + 0.06; return { terra }; };
/** Vols dels cops marcats sobre el terreny del forat: l'inici i el final són els de debò */
export const tramsMarcats = (e: EscenaForat, cops: { inici: Punt; final: Punt; pal?: TipusPal | null }[]): Tram[] => cops.map((c) => ({ a: local(e, c.inici), b: local(e, c.final), pal: c.pal })).filter((c) => Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z) > 1.5).map((c) => ({ v: reconstrueix(c.a, c.b, c.pal, medi(e)), previst: false }));
/** Vol previst: el cop que en pla fa `metres`, posat sobre el terreny de debò i en direcció a `cap` */
export function tramPrevist(e: EscenaForat, des: Punt, cap: Punt, metres: number, pal: TipusPal): Tram { const a = local(e, des), b = local(e, cap), dx = b.x - a.x, dz = b.z - a.z; return { v: simula(sortidaPer(metres, dx, dz, pal), medi(e), a.x, a.z), previst: true }; }

/** Dibuixa vols com a cintes de llum de gruix constant a la pantalla. La geometria es fa un sol cop; en animar només canvia fins on es pinta. */
export function creaTraces(e: EscenaForat, trams: Tram[]) {
  const g = new T.Group(), D: { dispose(): void }[] = [], mat = (color: string, punts: boolean) => {
    const m = new T.MeshBasicMaterial({ color, fog: false, transparent: true, opacity: 0.95, toneMapped: false }); D.push(m);
    // Gruix constant a la pantalla: ni una canonada a prop ni un fil a lluny
    m.onBeforeCompile = (q) => { q.vertexShader = `varying float vLlarg; attribute float llarg;\n${q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLlarg = llarg; float lluny = -(modelViewMatrix * vec4(position, 1.)).z; transformed += normal * (clamp(lluny * .0032, .02, 1.6) - .42);')}`; q.fragmentShader = `varying float vLlarg;\n${q.fragmentShader.replace('#include <map_fragment>', punts ? '#include <map_fragment>\nif (fract(vLlarg / 7.) > .56) discard;' : '#include <map_fragment>')}`; };
    m.customProgramCacheKey = () => `traca-${punts}`; return m;
  };
  const ple = mat(LLIMA, false), punts = mat('#ffffff', true), bola = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: '#ffffff', fog: false, toneMapped: false })); D.push(bola.geometry, bola.material); g.add(bola);
  const cossos = trams.map(({ v, previst }) => {
    const ix = simplifica(v), P = ix.map((i) => new T.Vector3(v.p[i * 4]!, v.p[i * 4 + 1]! + 0.12, v.p[i * 4 + 2]!)), c = new T.CatmullRomCurve3(P, false, 'centripetal'), N = Math.min(220, Math.max(24, P.length)), R = 6, G = new T.BufferGeometry(), p: number[] = [], n: number[] = [], ll: number[] = [], I: number[] = [], temps: number[] = []; let suma = 0; const abans = P[0]!.clone(), t = new T.Vector3(), b1 = new T.Vector3(), b2 = new T.Vector3(), q = new T.Vector3();
    // El tub es fa a passos de temps, no de distància: així el que es pinta va amb el rellotge del vol
    for (let i = 0; i <= N; i++) { const u = i / N; c.getPoint(u, q); suma += q.distanceTo(abans); abans.copy(q); const k = u * (ix.length - 1), k0 = Math.floor(k), t0 = v.p[ix[k0]! * 4 + 3]!, t1 = v.p[ix[Math.min(ix.length - 1, k0 + 1)]! * 4 + 3]!; temps.push(t0 + (t1 - t0) * (k - k0)); c.getTangent(u, t); b1.set(-t.z, 0, t.x); if (b1.lengthSq() < 1e-6) b1.set(1, 0, 0); b1.normalize(); b2.crossVectors(t, b1).normalize(); for (let j = 0; j < R; j++) { const a = (j / R) * Math.PI * 2, x = b1.x * Math.cos(a) + b2.x * Math.sin(a), y = b2.y * Math.sin(a), z = b1.z * Math.cos(a) + b2.z * Math.sin(a); p.push(q.x + x * 0.42, q.y + y * 0.42, q.z + z * 0.42); n.push(x, y, z); ll.push(suma); } if (i) for (let j = 0; j < R; j++) { const A = (i - 1) * R + j, B = (i - 1) * R + ((j + 1) % R), C = i * R + j, E = i * R + ((j + 1) % R); I.push(A, C, B, B, C, E); } }
    G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); G.setAttribute('llarg', new T.Float32BufferAttribute(ll, 1)); G.setIndex(I); const x = new T.Mesh(G, previst ? punts : ple); x.frustumCulled = false; x.renderOrder = 6; g.add(x); D.push(G); return { v, G, x, temps, N, R };
  });
  e.s.add(g); const tot = cossos.reduce((s, c) => s + c.v.durada, 0) || 1, lloc = new T.Vector3();
  return {
    /** Segons que duren tots els vols, l'un darrere l'altre */ durada: tot,
    /** Pinta fins a la fracció `u` del temps total */
    posa(u: number) { let r = lim(u) * tot; bola.visible = cossos.length > 0; for (const c of cossos) { c.x.visible = r > 0; let i = 0; while (i < c.N && c.temps[i + 1]! <= r) i++; c.G.setDrawRange(0, r >= c.v.durada ? Infinity : i * c.R * 6); if (r > 0) { bolaA(c.v, r, lloc); bola.position.copy(lloc).y += 0.12; } r -= c.v.durada; } this.mida(); },
    /** La bola es veu igual de gran de prop que de lluny */ mida() { bola.scale.setScalar(Math.max(0.12, Math.min(1.5, e.cam.position.distanceTo(bola.position) / 150))); },
    llenca() { e.s.remove(g); D.forEach((x) => x.dispose()); },
  };
}
