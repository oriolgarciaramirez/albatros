import * as T from 'three';
import type { Posicions, Punt } from '../tipus';
import { avanca, distancia, pla, rumb } from '../lib/geo';
import { alcada, dinsDe, type Arbre, type Contorn, type Relleu } from '../lib/relleu';
import { colorPendent } from './Relleu';
import { urlTessela } from './mapes-url';

export type DadesForat = { relleu: Relleu; contorns: Contorn[]; arbres: Arbre[]; pos: Posicions; linia: Punt[] };
const N = (z: number) => 2 ** z * 256;
const merc = (p: Punt, z: number) => ({ x: ((p.lng + 180) / 360) * N(z), y: ((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * N(z) });

/** Escena d'un forat: terreny de l'ICGC, ortofoto, arbres i bandera. Coordenades locals en metres: x est, y amunt, −z nord. */
export function creaForat(canvas: HTMLCanvasElement, d: DadesForat, avisa: () => void) {
  const { relleu, linia, pos } = d, o = linia[0]!, fi = linia.at(-1)!, llarg = linia.slice(1).reduce((s, p, i) => s + distancia(linia[i]!, p), 0), dir = rumb(o, fi);
  const r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  r.outputColorSpace = T.SRGBColorSpace;
  const s = new T.Scene(); s.background = new T.Color('#b5d3ea'); s.fog = new T.Fog('#c4dbea', 350, 1100);
  s.add(new T.HemisphereLight('#ffffff', '#7b8f6a', 1.5)); const sol = new T.DirectionalLight('#fff4de', 2); sol.position.set(-200, 260, 120); s.add(sol);
  const cam = new T.PerspectiveCamera(48, 1, 1, 3000);
  const llença: { dispose(): void }[] = [], reg = <X extends { dispose(): void }>(x: X) => { llença.push(x); return x; };
  // Rectangle orientat amb el forat
  const costat = Math.max(90, Math.min(150, llarg * 0.35)), abans = 70, despres = 80, pas = Math.max(3, Math.min(6, llarg / 90));
  const nx = Math.round((costat * 2) / pas), ny = Math.round((llarg + abans + despres) / pas), base = alcada(relleu, o) ?? 0;
  const eix = (c: number, l: number): Punt => avanca(avanca(o, dir, l), dir + 90, c);
  const local = (p: Punt) => { const q = pla(o, p); return { x: q.e, z: -q.n }; };
  let exag = 1;
  let ultima = base;
  // On no hi ha dada es continua a la mateixa alçada del costat, perquè no surti una paret
  const alt = (p: Punt) => { ultima = alcada(relleu, p) ?? ultima; return (ultima - base) * exag; };
  const nodes: Punt[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) nodes.push(eix(-costat + (i / nx) * 2 * costat, -abans + (j / ny) * (llarg + abans + despres)));
  // Textura: contorns pintats a sota i ortofoto a sobre a mesura que arriba
  const z = llarg > 420 ? 17 : 18, M = nodes.map((p) => merc(p, z)), mx = Math.min(...M.map((q) => q.x)), my = Math.min(...M.map((q) => q.y)), w = Math.max(...M.map((q) => q.x)) - mx, h = Math.max(...M.map((q) => q.y)) - my, e = Math.min(1, 2048 / Math.max(w, h));
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * e); cv.height = Math.ceil(h * e);
  const x = cv.getContext('2d')!; x.scale(e, e); x.fillStyle = '#5f8a4c'; x.fillRect(0, 0, w, h);
  const COL = { c: '#83b765', t: '#8fc46f', g: '#a6d684', b: '#ecdcae', a: '#4f8fc0' };
  for (const t of ['c', 't', 'a', 'b', 'g'] as const) { x.fillStyle = COL[t]; for (const c of d.contorns) if (c.t === t) { x.beginPath(); c.p.forEach((p, i) => { const q = merc(p, z); if (i) x.lineTo(q.x - mx, q.y - my); else x.moveTo(q.x - mx, q.y - my); }); x.fill(); } }
  const tex = reg(new T.CanvasTexture(cv)); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
  let mort = false, falten = 0, orto = false;
  for (let tx = Math.floor(mx / 256); tx * 256 < mx + w; tx++) for (let ty = Math.floor(my / 256); ty * 256 < my + h; ty++) {
    const im = new Image(); im.crossOrigin = 'anonymous'; falten++;
    const fet = () => { if (--falten === 0 && !mort) { tex.needsUpdate = true; avisa(); } };
    im.onload = () => { if (!mort) { x.drawImage(im, tx * 256 - mx, ty * 256 - my, 256.5, 256.5); orto = true; if (falten % 8 === 1) { tex.needsUpdate = true; avisa(); } } fet(); }; im.onerror = fet;
    im.src = urlTessela('orto', z, tx, ty);
  }
  const g = reg(new T.BufferGeometry()), P = new Float32Array(nodes.length * 3), UV = new Float32Array(nodes.length * 2), C = new Float32Array(nodes.length * 3).fill(1), I: number[] = [];
  nodes.forEach((p, i) => { const q = local(p); P[i * 3] = q.x; P[i * 3 + 2] = q.z; UV[i * 2] = (M[i]!.x - mx) / w; UV[i * 2 + 1] = 1 - (M[i]!.y - my) / h; });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(I);
  const mat = reg(new T.MeshLambertMaterial({ map: tex, vertexColors: true })), terra = new T.Mesh(g, mat); s.add(terra);
  // Arbres
  const L2 = llarg + abans + despres, arb = d.arbres.map((a) => ({ a, q: pla(o, a) })).filter(({ q }) => { const l = q.e * Math.sin((dir * Math.PI) / 180) + q.n * Math.cos((dir * Math.PI) / 180), c = q.e * Math.cos((dir * Math.PI) / 180) - q.n * Math.sin((dir * Math.PI) / 180); return l > -abans + 4 && l < L2 - abans - 4 && Math.abs(c) < costat - 4; }).filter(({ a }) => !d.contorns.some((c) => (c.t === 'g' || c.t === 't') && dinsDe(c.p, a))).slice(0, 1800);
  const copa = reg(new T.IcosahedronGeometry(1, 1)), tronc = reg(new T.CylinderGeometry(0.12, 0.18, 1, 5)), mc = reg(new T.MeshLambertMaterial({ color: '#ffffff' })), mt = reg(new T.MeshLambertMaterial({ color: '#6a5140' }));
  { const p = copa.attributes.position!; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.28 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 11 + p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } copa.setAttribute('normal', new T.BufferAttribute(new Float32Array(p.array), 3)); copa.normalizeNormals(); }
  const ic = new T.InstancedMesh(copa, mc, arb.length), it = new T.InstancedMesh(tronc, mt, arb.length); ic.frustumCulled = it.frustumCulled = false; s.add(ic, it);
  arb.forEach((_, i) => { const v = (i * 37) % 17 / 17; ic.setColorAt(i, new T.Color().setHSL(0.27 + v * 0.05, 0.32 + v * 0.1, 0.24 + v * 0.09)); });
  // Bandera, tee i línia de joc
  const extres = new T.Group(); s.add(extres);
  const roig = reg(new T.MeshBasicMaterial({ color: '#e0301e', side: T.DoubleSide })), blanc = reg(new T.MeshBasicMaterial({ color: '#ffffff' })), groc = reg(new T.MeshBasicMaterial({ color: '#d7f56c' }));
  const gp = reg(new T.CylinderGeometry(0.12, 0.12, 9, 8)), gb = reg(new T.BufferGeometry()); gb.setAttribute('position', new T.Float32BufferAttribute([0, 9, 0, 3.6, 7.9, 0, 0, 6.8, 0], 3));
  const gt = reg(new T.SphereGeometry(0.9, 12, 10));
  let lin: T.BufferGeometry | null = null;
  const corba = new T.CatmullRomCurve3(linia.map((p) => { const q = local(p); return new T.Vector3(q.x, 0, q.z); }), false, 'centripetal');
  const alPla = (v: T.Vector3): Punt => avanca(avanca(o, 0, -v.z), 90, v.x);
  let pendents = false;
  function alca() {
    nodes.forEach((p, i) => { P[i * 3 + 1] = alt(p); });
    g.attributes.position!.needsUpdate = true; g.computeVertexNormals();
    // Pendents en color sobre l'ortofoto
    nodes.forEach((p, i) => { let c: string | null = null; if (pendents) { const a = alcada(relleu, avanca(p, 0, 4)), b = alcada(relleu, avanca(p, 180, 4)), e1 = alcada(relleu, avanca(p, 90, 4)), w1 = alcada(relleu, avanca(p, 270, 4)); if (a !== null && b !== null && e1 !== null && w1 !== null) c = colorPendent((Math.hypot(a - b, e1 - w1) / 8) * 100); } const k = c ? new T.Color(c).multiplyScalar(1.6) : new T.Color(1, 1, 1); C.set([k.r, k.g, k.b], i * 3); });
    g.attributes.color!.needsUpdate = true;
    const m = new T.Matrix4(), q = new T.Quaternion(); arb.forEach(({ a, q: v }, i) => { const y = alt(a), R = Math.max(1.4, Math.min(5.5, a.alt * 0.27)); q.setFromAxisAngle(new T.Vector3(0, 1, 0), i); ic.setMatrixAt(i, m.compose(new T.Vector3(v.e, y + a.alt - R * 1.05, -v.n), q, new T.Vector3(R, R * 1.15, R))); it.setMatrixAt(i, m.compose(new T.Vector3(v.e, y + (a.alt - R) / 2, -v.n), q, new T.Vector3(1.4, a.alt - R, 1.4))); }); ic.instanceMatrix.needsUpdate = it.instanceMatrix.needsUpdate = true;
    extres.clear();
    if (pos.centre) { const c = local(pos.centre), b = new T.Group(); b.position.set(c.x, alt(pos.centre), c.z); const p = new T.Mesh(gp, blanc); p.position.y = 4.5; b.add(p, new T.Mesh(gb, roig)); extres.add(b); }
    { const t = new T.Mesh(gt, blanc); t.position.set(0, alt(o) + 0.9, 0); extres.add(t); }
    lin?.dispose(); const pts = Array.from({ length: 61 }, (_, i) => { const v = corba.getPointAt(i / 60); v.y = alt(alPla(v)) + 1.2; return v; });
    lin = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 0.42, 6); extres.add(new T.Mesh(lin, groc));
  }
  alca();
  /** Els arbres que taparien la càmera s'amaguen mentre hi passa per sobre */
  const amagats = new Set<number>(), M0 = new T.Matrix4().makeScale(0, 0, 0), M1 = new T.Matrix4(), desats = new Map<number, T.Matrix4>();
  function aparta() {
    let canvi = false;
    arb.forEach(({ a, q }, i) => { const prop = Math.hypot(q.e - cam.position.x, -q.n - cam.position.z) < 17 && altCam(cam.position) + a.alt > cam.position.y - 9; if (prop === amagats.has(i)) return; canvi = true; if (prop) { ic.getMatrixAt(i, M1); desats.set(i, M1.clone()); ic.setMatrixAt(i, M0); amagats.add(i); } else { ic.setMatrixAt(i, desats.get(i)!); amagats.delete(i); } });
    if (canvi) ic.instanceMatrix.needsUpdate = true;
  }
  const dibuixa = () => { aparta(); r.render(s, cam); };
  const altCam = (v: T.Vector3) => alt(alPla(v));
  /** Vol: t de 0 a 1. Surt de darrere del tee, segueix la línia i acaba mirant el green des de dalt. */
  function vola(t: number) {
    const u = t < 0.82 ? t / 0.82 : 1, f = Math.max(0, (t - 0.82) / 0.18), e1 = u * u * (3 - 2 * u), L = corba.getLength(), ini = corba.getPointAt(0), tg = corba.getTangentAt(0), k = -45 + e1 * (L - 25), p = k < 0 ? ini.clone().addScaledVector(tg, k) : corba.getPointAt(Math.min(1, k / L));
    const mira = corba.getPointAt(Math.min(1, Math.max(0, (k + 75) / L))); mira.y = altCam(mira) + 2;
    const alçada = 19 + 13 * Math.sin(Math.min(1, e1 * 1.1) * Math.PI) ** 0.8; p.y = Math.max(altCam(p), altCam(mira) - 6) + alçada;
    if (f > 0) { const c = corba.getPointAt(1), a = Math.atan2(p.x - c.x, p.z - c.z) + f * 1.1, R = 42; const q = new T.Vector3(c.x + Math.sin(a) * R, altCam(c) + alçada + 6 * f, c.z + Math.cos(a) * R); p.lerp(q, Math.min(1, f * 1.6)); mira.lerp(new T.Vector3(c.x, altCam(c) + 2, c.z), Math.min(1, f * 2)); }
    cam.position.copy(p); cam.lookAt(mira); return Math.max(0, Math.min(llarg, k + 45));
  }
  const vista = () => { const m = corba.getPointAt(0.5), d1 = llarg * 0.62 + 90; const a = (dir * Math.PI) / 180, v = new T.Vector3(m.x - Math.sin(a) * d1 * 0.8, altCam(m) + d1 * 0.62, m.z + Math.cos(a) * d1 * 0.8); cam.position.copy(v); const q = new T.Vector3(m.x, altCam(m), m.z); cam.lookAt(q); return q; };
  return {
    r, s, cam, dibuixa, vola, vista, llarg, ambOrto: () => orto,
    exagera(k: number) { exag = k; alca(); }, ambPendents(v: boolean) { pendents = v; alca(); },
    mida(wp: number, hp: number, dens = Math.min(2, devicePixelRatio)) { r.setPixelRatio(dens); r.setSize(wp, hp, false); cam.aspect = wp / hp; cam.fov = wp > hp ? 48 : 60; cam.updateProjectionMatrix(); },
    llenca() { mort = true; lin?.dispose(); llença.forEach((q) => q.dispose()); ic.dispose(); it.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
export type EscenaForat = ReturnType<typeof creaForat>;
