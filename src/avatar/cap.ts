import * as T from 'three';
import type { Avatar } from '../tipus';
import { BOQUES, CARES, CELLES, NASSOS, ULLS } from './peces';
import { capsula, ellipsoide, mix, normal, ss, talla, uneix, type Sdf, type V3 } from './sdf';

/** El cap: volum, faccions i on neix cada cosa. Coordenades des del centre del cap: X cap a l'esquerra del golfista, Y amunt i Z endavant. */
export type Cap = { a: number; b: number; c: number; base: Sdf; tot: Sdf; /** Z de la cara en un punt, vist de davant */ z: (x: number, y: number, f?: Sdf) => number; ull: { x: number; y: number }; boca: { y: number; w: number }; /** Positiu on hi ha cabell */ closca: (x: number, y: number, z: number) => number; /** Positiu on hi ha barba */ barba: (x: number, y: number, z: number, quina: Avatar['barba']) => number };
export const interp = (x: number, X: number[], Y: number[]) => { if (x <= X[0]!) return Y[0]!; for (let i = 1; i < X.length; i++) if (x <= X[i]!) return mix(Y[i - 1]!, Y[i]!, (x - X[i - 1]!) / (X[i]! - X[i - 1]!)); return Y[Y.length - 1]!; };
const LX = [0, 0.35, 0.6, 0.85, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 1.95, 2.2, 2.7, 3.15], LY = [2.15, 2.3, 2.0, 1.4, 0.75, 0.05, -0.6, -0.75, -0.2, 0.35, 0.5, -0.4, -1.9, -2.7, -2.85];

export function creaCap(v: Avatar): Cap {
  const F = CARES[v.cara] ?? CARES[0]!, d = v.sexe === 'd', fi = F.fi + (d ? 0.05 : 0), { a, b, c, p } = F;
  const base: Sdf = (x, y, z) => { const t = -y / b, w = 1 - fi * ss(-0.05, 1, t) + F.galta * Math.exp(-(((t - 0.3) / 0.24) ** 2)) - 0.03 * ss(0.3, 1, -t), wz = 1 - 0.1 * ss(0.1, 1, t); return ellipsoide(x, y, z, [0, 0, 0], [a * w, b, c * wz], p); };
  const z = (x: number, y: number, f: Sdf = base) => { let q = c + 2; for (let i = 0; i < 60; i++) { const e = f(x, y, q); if (Math.abs(e) < 0.002) break; q -= e * 0.8; if (q < -c) break; } return q; };
  const N = NASSOS[v.nas.f] ?? NASSOS[0]!, kn = 1 + 0.4 * v.nas.mida, yn = -0.95 + 0.55 * v.nas.y, r = N.r * kn, zn = z(0, yn), pn: V3 = [0, yn - (N.baix ?? 0) * kn, zn - r * 0.5 + N.surt * kn], dalt: V3 = [0, yn + 1.5, z(0, yn + 1.5) - 0.32], yo = -0.45;
  const tot: Sdf = (x, y, q) => {
    let e = base(x, y, q); const X = Math.abs(x);
    if (X > a * 0.7) { const o = talla(ellipsoide(X, y, q, [a * 0.985, yo, -0.35], [0.5, 1.05, 0.72], 2.2), -ellipsoide(X, y, q, [a + 0.5, yo + 0.04, -0.12], [0.34, 0.66, 0.42]), 0.16); e = uneix(e, o, 0.22); }
    if (q > c * 0.5 && X < 1.8 && Math.abs(y - yn) < 2.4) { let n = ellipsoide(x, y, q, pn, [r * N.ample, r * 0.88, r]); if (N.pont) n = uneix(n, capsula(x, y, q, dalt, [0, yn + 0.15, pn[2] - r * 0.25], N.pont * 0.7, r * 0.55), 0.35); e = uneix(e, n, 0.3); }
    return e;
  };
  const my = -2.35 + 0.5 * v.boca.y, w = 1.0 * (1 + 0.35 * v.boca.mida);
  const linia = (x: number, z0: number) => { const s = v.cabell === 'mitja' || v.cabell === 'llarg' || v.cabell === 'cua' || v.cabell === 'monyo' ? 0.25 : 0, az = Math.atan2(Math.abs(x) / a, z0 / c); return interp(az, LX, LY) + s * ss(0.9, 0.3, az) + (d && az > 1.02 && az < 1.4 ? 0.5 : 0); };
  const barba: Cap['barba'] = (x, y, q, quina) => {
    if (quina === 'cap') return -1; const X = Math.abs(x), big = 0.34 - Math.hypot(Math.max(0, X - 0.75) * 0.8, y - (my + 0.72 - 0.3 * ss(0.5, 1.7, X))), llavi = Math.hypot(x / (w * 1.28), (y - my) / 0.5) - 1;
    if (quina === 'bigoti') return Math.min(big, q); const galta = interp(X, [0, w * 0.8, w * 1.35, 2.3, 3.2, 3.9, 4.4], [my - 0.42, my - 0.42, my + 0.3, my + 0.62, my + 1.15, my + 2.1, my + 2.6]); let m = Math.min(galta - y, (q + 0.55) * 0.8);
    if (quina === 'perilla') m = Math.min(m, 1.3 - X - 0.35 * ss(my, my - 2, y)); return Math.min(Math.max(m, big), llavi * 0.55, q + 0.55);
  };
  return { a, b, c, base, tot, z, ull: { x: 1.62 + 0.4 * v.ull.sep, y: 0.12 + 0.6 * v.ull.y }, boca: { y: my, w }, closca: (x, y, q) => y - linia(x, q), barba };
}

type Reg = <X extends { dispose(): void }>(x: X) => X;
const llenc = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.translate(w / 2, h / 2); x.scale(w / 110, w / 110); x.lineCap = x.lineJoin = 'round'; return { c, x }; };
/** Un pedaç que s'enganxa a la cara: una quadrícula plana projectada sobre el volum */
function pedac(cap: Cap, cx: number, cy: number, w: number, h: number, gir: number, mirall: boolean, fora: number, f = cap.base): T.BufferGeometry {
  const n = 14, P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], co = Math.cos(gir), si = Math.sin(gir);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n - 0.5, q = j / n - 0.5, x = cx + u * w * co - q * h * si, y = cy + u * w * si + q * h * co, z = cap.z(x, y, f), e = normal(f, x, y, z, 0.1); P.push(x + e[0] * fora, y + e[1] * fora, z + e[2] * fora); N.push(...e); U.push(mirall ? 0.5 - u : u + 0.5, q + 0.5); if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** Tub que segueix uns punts sobre la cara, amb gruix variable: celles i bigotis */
function cinta(cap: Cap, pts: [number, number][], g0: number, g1: number, alt: number): T.BufferGeometry {
  const c = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0))), n = 22, m = 8, P: number[] = [], I: number[] = [];
  for (let i = 0; i <= n; i++) { const s = i / n, q = c.getPoint(s), t = c.getTangent(s), g = mix(g0, g1, s) * Math.min(1, Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 6))) + 0.004, e = normal(cap.base, q.x, q.y, cap.z(q.x, q.y), 0.1); for (let k = 0; k <= m; k++) { const f = (k / m) * Math.PI * 2, o = Math.cos(f) * g, x = q.x - t.y * o, y = q.y + t.x * o, z = cap.z(x, y), u = Math.sin(f) * alt * (g / Math.max(g0, g1)) + 0.02; P.push(x + e[0] * u, y + e[1] * u, z + e[2] * u); if (i < n && k < m) { const a = i * (m + 1) + k; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export type Faccions = { grup: T.Group; pinta: (a: Avatar) => void; mirada: (x: number, y: number) => void; cara: (tanca: number, somriu: number) => void };
/** Ulls, celles, boca i galtes. Cada peça és independent i surt del catàleg de `peces.ts`. */
export function creaFaccions(v: Avatar, cap: Cap, reg: Reg): Faccions {
  const grup = new T.Group(), d = v.sexe === 'd', U = ULLS[v.ull.f] ?? ULLS[0]!, uIris = { value: new T.Color(v.ulls) }, uMira = { value: new T.Vector2() }, uTanca = { value: 0 }, uSom = { value: 0 }, uR = { value: (U.iris ?? 18) / 110 }, VEL = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const afegeix = (g: T.BufferGeometry, m: T.Material, o = 0) => { const x = new T.Mesh(reg(g), m); x.renderOrder = o; x.receiveShadow = true; grup.add(x); return x; };
  // Ull: vermell, l'obertura; verd, la parpella; blau, l'ull d'una peça. L'iris es calcula, i així pot mirar i parpellejar
  { const { c, x } = llenc(256, 256); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.restore(); x.globalCompositeOperation = 'lighter';
    if (U.obert) { x.fillStyle = '#f00'; x.fill(new Path2D(U.obert)); } if (U.linia) { x.strokeStyle = '#0f0'; x.lineWidth = U.obert ? (d ? 8.5 : 6) : 9; x.stroke(new Path2D(U.linia)); if (d && U.obert) { x.lineWidth = 5.5; x.stroke(new Path2D('M33 -8L45 -17M24 -19L33 -30')); } } if (U.ple) { x.fillStyle = '#00f'; x.fill(new Path2D(U.ple)); if (d) { x.strokeStyle = '#00f'; x.lineWidth = 5; x.stroke(new Path2D('M9 -17L19 -27M14 -8L26 -13')); } }
    const t = reg(new T.CanvasTexture(c)); t.anisotropy = 4;
    const m = reg(new T.MeshPhysicalMaterial({ map: t, roughness: 0.75, specularIntensity: 0.25, envMapIntensity: 0.4, ...VEL }));
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uIris, uMira, uTanca, uR }); s.fragmentShader = 'uniform vec3 uIris; uniform vec2 uMira; uniform float uTanca, uR;\n' + s.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
      { vec2 q = vMapUv - .5; float ob = max(.05, 1. - uTanca), y0 = -.06; vec2 p = vec2(q.x, (q.y - y0) / ob + y0); vec3 f = abs(p.y) < .5 ? texture2D(map, p + .5).rgb : vec3(0.);
        float obert = smoothstep(.35, .65, f.r), linia = smoothstep(.35, .65, f.g), ple = smoothstep(.35, .65, f.b);
        float tq = smoothstep(.75, .95, uTanca) ; vec2 c = uMira * vec2(.12, .09); float dd = length(p - c) / uR, aa = fwidth(dd) * 1.2;
        vec3 col = vec3(.96, .965, .955) * (1. - .30 * smoothstep(-.02, .26, p.y)); float alc = (p.y - c.y) / uR;
        vec3 iris = uIris * (.85 + .95 * smoothstep(.5, -.9, alc)); iris *= 1. - .55 * smoothstep(.74, .98, dd); iris = mix(vec3(.018), iris, smoothstep(.44 - aa, .44 + aa, dd));
        col = mix(col, iris, 1. - smoothstep(1. - aa, 1. + aa, dd)); float br = length(p - c - vec2(-.34, .42) * uR) / uR, b2 = length(p - c - vec2(.36, -.40) * uR) / uR; col = mix(col, vec3(1.), (1. - smoothstep(.22, .22 + aa, br)) + .55 * (1. - smoothstep(.11, .11 + aa, b2)));
        vec3 fosc = vec3(.035, .022, .018); col = mix(col, fosc, linia); vec3 cp = mix(fosc, uIris * .35, .35); cp = mix(cp, vec3(1.), (1. - smoothstep(.20, .26, length(p - vec2(-.045, .09)) * 7.)) * .95); col = mix(col, cp, ple);
        float a = max(obert, max(linia, ple)); a = mix(a, max(smoothstep(.022, .012, abs(q.y - y0 + q.x * q.x * .35 - .03)) * step(abs(q.x), .34), 0.), tq); col = mix(col, fosc, tq);
        diffuseColor = vec4(col, a); if (a < .01) discard; }`); }; m.customProgramCacheKey = () => 'ullpeca2';
    const w = 2.75 * (1 + 0.32 * v.ull.mida); for (const s of [1, -1]) afegeix(pedac(cap, s * cap.ull.x, cap.ull.y, w, w, s * 0.42 * v.ull.gir, s < 0, 0.02), m, 3);
  }
  const mCella = reg(new T.MeshPhysicalMaterial({ roughness: 0.75, sheen: 0.4, sheenRoughness: 0.5 }));
  { const C = CELLES[v.cella.f] ?? CELLES[0]!, k = 0.0245 * (1 + 0.3 * v.cella.mida), cx = 1.7 + 0.4 * v.cella.sep, cy = cap.ull.y + 1.52 + 0.55 * v.cella.y, gi = 0.5 * v.cella.gir; for (const s of [1, -1]) { const pts = C.p.map(([x, y]): [number, number] => { const X = x * k, Y = -y * k; return [s * (cx + X * Math.cos(gi) - Y * Math.sin(gi)), cy + X * Math.sin(gi) + Y * Math.cos(gi)]; }); const x = afegeix(cinta(cap, s > 0 ? pts : pts.reverse(), (s > 0 ? C.g0 : C.g1) * k * 0.5, (s > 0 ? C.g1 : C.g0) * k * 0.5, 0.11), mCella); x.castShadow = false; } }
  const llavi = { value: new T.Color() };
  { const B = BOQUES[v.boca.f] ?? BOQUES[0]!, { c, x } = llenc(384, 384), pinta = (q: string | undefined, col: string) => { if (q) { x.fillStyle = col; x.fill(new Path2D(q)); } }; pinta(B.dins, '#5a1418'); if (B.dins) { x.save(); x.clip(new Path2D(B.dins)); pinta(B.llengua, '#d9605f'); x.restore(); } pinta(B.dents, '#fbfaf5'); pinta(B.llavi, '#ff00ff'); if (B.linia) { x.strokeStyle = '#4a1a18'; x.lineWidth = B.g ?? 5; x.stroke(new Path2D(B.linia)); if (B.clot) { x.lineWidth = 4; x.stroke(new Path2D('M-34 -10L-30 -3M34 -10L30 -3')); } }
    const t = reg(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = reg(new T.MeshPhysicalMaterial({ map: t, roughness: 0.45, clearcoat: 0.25, ...VEL }));
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uSom, llavi }); s.fragmentShader = 'uniform float uSom; uniform vec3 llavi;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 q = vMapUv - .5; q.x /= 1. + .12 * uSom; q.y -= uSom * (q.x * q.x * 1.1 - .035); vec4 tx = texture2D(map, q + .5); float ma = smoothstep(.25, .0, tx.g) * step(.4, tx.r) * step(.4, tx.b); tx.rgb = mix(tx.rgb, llavi, ma); diffuseColor = tx; if (tx.a < .01) discard;'); }; m.customProgramCacheKey = () => 'bocapeca1';
    const w = 3.4 * (1 + 0.35 * v.boca.mida); afegeix(pedac(cap, 0, cap.boca.y, w, w, 0.35 * v.boca.gir, false, 0.02), m, 2); }
  return { grup, mirada: (x, y) => { uMira.value.set(x, y); }, cara: (t, s) => { uTanca.value = U.obert || U.ple ? t : 0; uSom.value = s; }, pinta: (a) => { uIris.value.set(a.ulls); mCella.color.set(a.colorCabell).multiplyScalar(0.9); mCella.sheenColor.set(a.colorCabell).lerp(new T.Color('#fff'), 0.2); llavi.value.set(a.pell).multiply(new T.Color(a.sexe === 'd' ? '#e06a72' : '#d98a80')); } };
}

/** Gorra o visera, fetes a mida del cap: la copa és el mateix cap una mica més gran */
export function creaBarret(v: Avatar, cap: Cap, tela: T.Material, fosc: T.Material): T.Group {
  const g = new T.Group(), visera = v.barret === 'visera', NX = 64, NY = visera ? 5 : 16, P: number[] = [], U: number[] = [], I: number[] = [], vora = (t: number) => mix(0.55, 2.05, ss(-0.9, 0.85, Math.sin(t)));
  const surt = (t: number, y: number, k: number): V3 => { const c = Math.cos(t), s = Math.sin(t); let r = 6; for (let i = 0; i < 40; i++) { const e = cap.base(c * r, y, s * r); r -= e * 0.8; if (Math.abs(e) < 0.003) break; } r = Math.max(0, r); const e = normal(cap.base, c * r, y, s * r, 0.1), q = 0.2 + 0.26 * ss(0, 0.45, k) * (0.6 + 0.4 * Math.max(0, s)); return [c * r + e[0] * q, y + e[1] * q, s * r + e[2] * q]; };
  const fila = (t: number, k: number) => { const y0 = vora(t); return surt(t, visera ? mix(y0, y0 + 1.15, k) : mix(y0, cap.b * 0.9995, Math.sin((k * Math.PI) / 2)), visera ? 0.1 : k); };
  for (let j = -1; j <= NY; j++) for (let i = 0; i <= NX; i++) { const t = (i / NX) * 2 * Math.PI, q = fila(t, Math.max(0, j) / NY); if (j < 0) { q[0] *= 0.95; q[2] *= 0.95; q[1] += 0.05; } P.push(...q); U.push((i / NX) * 6, (j / NY) * 2.2); }
  for (let j = 0; j < NY + 1; j++) for (let i = 0; i < NX; i++) { const p = j * (NX + 1) + i; I.push(p, p + NX + 1, p + 1, p + 1, p + NX + 1, p + NX + 2); }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); cg.setIndex(I); cg.computeVertexNormals(); g.add(new T.Mesh(cg, tela));
  if (!visera) { const b = new T.Mesh(new T.SphereGeometry(0.24, 14, 10), tela); b.scale.y = 0.55; b.position.y = cap.b + 0.5; g.add(b);
    for (let s = 0; s < 6; s++) { const t = (s / 6) * 2 * Math.PI + Math.PI / 2, l = Array.from({ length: 14 }, (_, j) => { const q = fila(t, (j / 13) * 0.97); return new T.Vector3(q[0] * 1.004, q[1] + 0.012, q[2] * 1.004); }); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l), 26, 0.022, 5), fosc)); const q = fila(t + Math.PI / 6, 0.62), n = normal(cap.base, ...q, 0.1), o = new T.Mesh(new T.TorusGeometry(0.1, 0.035, 6, 16), fosc); o.position.set(...q); o.lookAt(q[0] + n[0], q[1] + n[1], q[2] + n[2]); g.add(o); } }
  // Visera: làmina corbada amb gruix i la vora arrodonida
  const VP: number[] = [], VI: number[] = [], nx = 32, ny = 9, ll = 3.3, am = 1.02;
  for (const s of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const q = (i / nx) * 2 - 1, t = Math.PI / 2 - q * am, k = j / ny, w = surt(t, vora(t) + 0.04, 0.02), e = ll * k * Math.max(0, 1 - Math.abs(q) ** 2.6) ** 0.55, x = w[0] * (1 + 0.05 * k * (e / ll)), z = w[2] + e, corba = 0.052 * (x * x) * (k * 0.55 + 0.05); VP.push(x, w[1] - corba - 0.04 * e + (s ? -0.13 * Math.min(1, (1 - k) * 6 + 0.35) : 0), z); }
  const n = (nx + 1) * (ny + 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; VI.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2, n + p, n + p + 1, n + p + nx + 1, n + p + 1, n + p + nx + 2, n + p + nx + 1); } for (let i = 0; i < nx; i++) { const p = ny * (nx + 1) + i; VI.push(p, n + p, p + 1, p + 1, n + p, n + p + 1); }
  const vg = new T.BufferGeometry(); vg.setAttribute('position', new T.Float32BufferAttribute(VP, 3)); vg.setAttribute('uv', new T.Float32BufferAttribute(VP.flatMap((_, i) => (i % 3 ? [] : [VP[i]! / 4, VP[i + 2]! / 4])), 2)); vg.setIndex(VI); vg.computeVertexNormals(); g.add(new T.Mesh(vg, tela)); return g;
}

export function creaUlleres(v: Avatar, cap: Cap, mat: (c: string, o?: T.MeshPhysicalMaterialParameters) => T.Material): T.Group {
  const g = new T.Group(), sol = v.ulleres === 'sol', rod = v.ulleres === 'rodones', fina = v.ulleres === 'fines', marc = mat(sol ? '#16191c' : rod ? '#7a5632' : fina ? '#9aa1a6' : '#23211f', fina ? { roughness: 0.25, metalness: 1 } : { roughness: 0.3, clearcoat: 0.8 }), vidre = mat(sol ? '#10161a' : '#ffffff', { roughness: 0.06, clearcoat: 1, transparent: true, opacity: sol ? 0.9 : 0.1, side: T.DoubleSide, depthWrite: false });
  const cx = Math.max(1.5, cap.ull.x), y = cap.ull.y - 0.05, hx = Math.min(1.36, cx - 0.16), hy = rod ? hx : hx * (sol ? 0.82 : fina ? 0.62 : 0.78), z = Math.max(cap.z(cx - hx * 0.7, y), cap.z(cx, y)) + 0.3, tub = fina ? 0.05 : rod ? 0.085 : 0.13, inc = 0.2;
  for (const s of [1, -1]) {
    const f = new T.Shape(), c = rod ? hx : hx * (sol ? 0.75 : 0.5), cy = Math.min(c, hy); if (rod) f.absellipse(0, 0, hx, hy, 0, Math.PI * 2, false, 0); else { f.moveTo(-hx + c, -hy); f.lineTo(hx - c, -hy); f.quadraticCurveTo(hx, -hy, hx, -hy + cy); f.lineTo(hx, hy - cy * 0.6); f.quadraticCurveTo(hx, hy, hx - c * 0.6, hy); f.lineTo(-hx + c * 0.6, hy); f.quadraticCurveTo(-hx, hy, -hx, hy - cy * 0.6); f.lineTo(-hx, -hy + cy); f.quadraticCurveTo(-hx, -hy, -hx + c, -hy); }
    const p = new T.Group(); p.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(f.getPoints(14).slice(0, -1).map((q) => new T.Vector3(q.x, q.y, 0)), true), 72, tub, 8, true), marc)); const vd = new T.Mesh(new T.ShapeGeometry(f, 16), vidre); vd.renderOrder = 6; p.add(vd); p.position.set(s * cx, y, z); p.rotation.y = s * inc; g.add(p);
    const X = cx + hx * 0.98, z0 = z - hx * Math.sin(inc), lat = cap.a + 0.12; g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s * X, y + hy * 0.4, z0), new T.Vector3(s * (lat * 0.97 + 0.1), y + hy * 0.4, z0 - 1.0), new T.Vector3(s * (lat + 0.08), y + hy * 0.3, 0.6), new T.Vector3(s * (lat + 0.02), y - 0.05, -0.7)]), 24, tub * 0.8, 7), marc));
  }
  const B = cx - hx; g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-B, y + 0.12, z + hx * Math.sin(inc) * 0.95), new T.Vector3(0, y + 0.3, z + hx * Math.sin(inc) + 0.06), new T.Vector3(B, y + 0.12, z + hx * Math.sin(inc) * 0.95)]), 12, tub * 0.9, 7), marc)); return g;
}
