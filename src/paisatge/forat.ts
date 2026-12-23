import * as T from 'three';
import type { Posicions, Punt } from '../tipus';
import { avanca, distancia, pla, rumb } from '../lib/geo';
import { alcada, alcadaG, colorPendent, dinsDe, type Arbre, type Contorn, type Relleu } from '../lib/relleu';
import { urlTessela } from '../ui/mapes-url';
import { creaArbres, type Lloc } from './arbres';
import { creaCel, PALETES, type Llum } from './cel';
import { creaGespa } from './gespa';
import { atzar, normalAigua, texturaHerba, texturaSoroll } from './textures';

export type DadesForat = { relleu: Relleu; contorns: Contorn[]; arbres: Arbre[]; pos: Posicions; linia: Punt[]; colorTee?: string };
export type OpcionsForat = { llum?: Llum; /** Mòbils justos: menys arbres, ombres més petites i res d'herba alta */ lleuger?: boolean; ambLinia?: boolean; ambHerba?: boolean; /** Gespa plena al primer pla, encara que l'ortofoto sigui d'estiu sec */ verd?: boolean };
export type Pla = 'zenital' | 'aeria' | 'tee' | 'green' | 'portada';

const N = (z: number) => 2 ** z * 256, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), RAD = Math.PI / 180;
const merc = (p: Punt, z: number) => ({ x: ((p.lng + 180) / 360) * N(z), y: ((1 - Math.asinh(Math.tan(p.lat * RAD)) / Math.PI) / 2) * N(z) });
const suau = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const vora = (q: { x: number; y: number }, l: { x: number; y: number }[]) => { let m = Infinity; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[j]!, b = l[i]!, dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy)); } return m; };

/** Ortofoto de l'ICGC enganxada en un llenç, amb un color neutre a sota mentre no arriba. */
function mosaic(p: Punt[], z: number, max: number, avisa: () => void) {
  const M = p.map((q) => merc(q, z)), mx = Math.min(...M.map((q) => q.x)), my = Math.min(...M.map((q) => q.y)), w = Math.max(...M.map((q) => q.x)) - mx, h = Math.max(...M.map((q) => q.y)) - my, e = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * e); cv.height = Math.ceil(h * e); const x = cv.getContext('2d')!; x.scale(e, e); x.fillStyle = '#66784a'; x.fillRect(0, 0, w, h);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  let mort = false, falten = 0, total = 0, arribades = 0, meitat = false, fi!: () => void; const tot = new Promise<void>((ok) => { fi = ok; });
  for (let tx = Math.floor(mx / 256); tx * 256 < mx + w; tx++) for (let ty = Math.floor(my / 256); ty * 256 < my + h; ty++) {
    const im = new Image(); im.crossOrigin = 'anonymous'; falten++; total++;
    const fet = () => { if (--falten === 0) { if (!mort) { tex.needsUpdate = true; avisa(); } fi(); } };
    im.onload = () => { if (!mort) { x.drawImage(im, tx * 256 - mx, ty * 256 - my, 256.5, 256.5); arribades++; if (!meitat && falten < total * 0.45) { meitat = true; tex.needsUpdate = true; avisa(); } } fet(); }; im.onerror = fet; im.src = urlTessela('orto', z, tx, ty);
  }
  return { cv, tex, tot, uv: (q: Punt): [number, number] => { const m = merc(q, z); return [(m.x - mx) / w, 1 - (m.y - my) / h]; }, arribades: () => arribades, llenca: () => { mort = true; tex.dispose(); } };
}

/** Un forat amb el terreny, els arbres i els obstacles reals. Coordenades en metres des del tee: x est, y amunt, −z nord. */
export function creaForat(canvas: HTMLCanvasElement, d: DadesForat, avisa: () => void, op: OpcionsForat = {}) {
  const { relleu, linia, pos } = d, o = linia[0]!, fi = linia.at(-1)!, llarg = linia.slice(1).reduce((s, p, i) => s + distancia(linia[i]!, p), 0), dir = rumb(o, fi), sd = Math.sin(dir * RAD), cd = Math.cos(dir * RAD), P0 = PALETES[op.llum ?? 'dia'], fluix = !!op.lleuger;
  const r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = P0.exposicio; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, 0.6, 9000), temps = { value: 0 }, llença: { dispose(): void }[] = [], reg = <X extends { dispose(): void }>(x: X) => { llença.push(x); return x; };

  // Sol, cel i llum ambient treta del mateix cel
  const az = (dir + P0.costat) * RAD, el = P0.altura * RAD, dSol = V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const cel = creaCel(P0, dSol); reg(cel.geometry); reg(cel.material as T.Material);
  { const e = new T.Scene(); e.add(cel); const terra = new T.Mesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2).translate(0, -0.05, 0), new T.MeshBasicMaterial({ color: '#5a6b42', side: T.DoubleSide, depthTest: false })); terra.renderOrder = -5; e.add(terra); const pm = new T.PMREMGenerator(r), t = pm.fromScene(e, 0.02, 0.1, 10); s.environment = t.texture; llença.push(t); pm.dispose(); terra.geometry.dispose(); (terra.material as T.Material).dispose(); }
  s.environmentIntensity = P0.ambient; s.add(cel); s.fog = new T.Fog(P0.boira, 200, 3900);
  const sol = new T.DirectionalLight(P0.sol, P0.llum); sol.castShadow = true; s.add(sol, sol.target);

  // Rectangle orientat amb el forat: c de costat, l al llarg
  const costat = Math.max(95, Math.min(160, llarg * 0.36)), abans = 80, despres = 95, L2 = llarg + abans + despres, W2 = costat * 2, pas = fluix ? 4 : Math.max(2.2, Math.min(3.4, llarg / 150));
  const nx = Math.round(W2 / pas), ny = Math.round(L2 / pas), base = alcada(relleu, o) ?? 0;
  const cl = (e: number, n: number) => ({ c: e * cd - n * sd, l: e * sd + n * cd }), de = (c: number, l: number) => ({ e: c * cd + l * sd, n: -c * sd + l * cd });
  const punt = (e: number, n: number): Punt => avanca(avanca(o, 0, n), 90, e), local = (p: Punt) => { const q = pla(o, p); return { x: q.e, z: -q.n }; };
  let exag = 1, ultima = base, mort = false;
  // Els greens tenen un relleu més fi; a la vora es fon amb el general. On no hi ha dada es continua a l'alçada del costat
  const greens = [...relleu.greens.values()].filter((g) => distancia(o, { lat: g.lat, lng: g.lng }) < llarg + 400);
  const alt = (p: Punt) => {
    let z = alcada(relleu, p) ?? ultima; ultima = z;
    for (const g of greens) { const i = (p.lat - g.lat) / g.dlat, j = (p.lng - g.lng) / g.dlng, m = Math.min(i, j, g.ny - 1 - i, g.nx - 1 - j); if (m <= 0) continue; const f = alcadaG(g, p); if (f !== null) z += (f - z) * suau(0, 6, m); }
    return (z - base) * exag;
  };
  // Contorns en metres locals, només els que toquen el rectangle
  const cont = d.contorns.map((c) => ({ t: c.t, l: c.p.map((p) => { const q = pla(o, p), k = cl(q.e, q.n); return { x: k.c, y: k.l }; }) })).filter((c) => c.l.some((q) => Math.abs(q.x) < costat + 60 && q.y > -abans - 60 && q.y < llarg + despres + 60)).map((c) => ({ ...c, x0: Math.min(...c.l.map((q) => q.x)), x1: Math.max(...c.l.map((q) => q.x)), y0: Math.min(...c.l.map((q) => q.y)), y1: Math.max(...c.l.map((q) => q.y)) }));
  const dins = (l: { x: number; y: number }[], x: number, y: number) => { let k = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i]!, b = l[j]!; if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) k = !k; } return k; };
  const enfonsa = (c: number, l: number) => { let h = 0; for (const k of cont) { if ((k.t !== 'b' && k.t !== 'a') || c < k.x0 || c > k.x1 || l < k.y0 || l > k.y1 || !dins(k.l, c, l)) continue; const m = vora({ x: c, y: l }, k.l); h = k.t === 'b' ? -0.75 * suau(0, 3, m) : -1.6 * suau(0, 4, m); } return h; };

  // Màscares: 1) carrer, green, búnquer  2) ombra dels arbres, vora de búnquer, tee
  const res = Math.min(2048 / L2, 3.4), mw = Math.ceil(W2 * res), mh = Math.ceil(L2 * res), arbRect = d.arbres.map((a) => { const q = pla(o, a), k = cl(q.e, q.n); return { a, x: q.e, z: -q.n, c: k.c, l: k.l }; });
  const pinta = (f: (x: CanvasRenderingContext2D, traca: (l: { x: number; y: number }[]) => void) => void) => { const c = document.createElement('canvas'); c.width = mw; c.height = mh; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, mw, mh); x.globalCompositeOperation = 'lighter'; f(x, (l) => { x.beginPath(); l.forEach((q, i) => { const X = (q.x + costat) * res, Y = mh - (q.y + abans) * res; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.closePath(); x.fill(); }); const t = reg(new T.CanvasTexture(c)); t.anisotropy = 8; return t; };
  const m1 = pinta((x, traca) => { for (const [t, col] of [['c', '#f00'], ['g', '#0f0'], ['b', '#00f']] as const) { x.fillStyle = col; for (const c of cont) if (c.t === t) traca(c.l); } });
  const LLUNY = 9999, difumina = (x: CanvasRenderingContext2D, col: string, blur: number, f: () => void) => { x.save(); x.shadowColor = col; x.shadowBlur = blur * res; x.shadowOffsetX = LLUNY; x.translate(-LLUNY, 0); x.fillStyle = '#fff'; f(); x.restore(); };
  const m2 = pinta((x, traca) => {
    difumina(x, 'rgba(255,0,0,.34)', 3, () => { for (const a of arbRect) if (Math.abs(a.c) < costat && a.l > -abans && a.l < llarg + despres) { x.beginPath(); x.arc((a.c + costat) * res, mh - (a.l + abans) * res, a.a.alt * 0.26 * res, 0, 7); x.fill(); } });
    difumina(x, '#0f0', 2.2, () => { for (const c of cont) if (c.t === 'b') traca(c.l); });
    x.fillStyle = '#00f'; for (const c of cont) if (c.t === 't') traca(c.l);
  });
  const soroll = reg(texturaSoroll());

  // Terreny proper, amb el relleu del LiDAR i l'ortofoto refinada segons què hi ha a sobre
  const nodes: { p: Punt; x: number; z: number; c: number; l: number }[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const c = -costat + (i / nx) * W2, l = -abans + (j / ny) * L2, q = de(c, l); nodes.push({ p: punt(q.e, q.n), x: q.e, z: -q.n, c, l }); }
  const cant = [0, nx, ny * (nx + 1), nodes.length - 1].map((i) => nodes[i]!.p), prop = mosaic(cant, llarg > 330 || fluix ? 18 : 19, fluix ? 2048 : 3072, avisa); llença.push({ dispose: prop.llenca });
  const g = reg(new T.BufferGeometry()), P = new Float32Array(nodes.length * 3), UV = new Float32Array(nodes.length * 2), A = new Float32Array(nodes.length * 2), C = new Float32Array(nodes.length * 4), I: number[] = [];
  nodes.forEach((q, i) => { P[i * 3] = q.x; P[i * 3 + 2] = q.z; UV.set(prop.uv(q.p), i * 2); A[i * 2] = (q.c + costat) / W2; A[i * 2 + 1] = (q.l + abans) / L2; });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setAttribute('aA', new T.BufferAttribute(A, 2)); g.setAttribute('aP', new T.BufferAttribute(C, 4)); g.setIndex(I);
  const U = { uM: { value: m1 }, uK: { value: m2 }, uN: { value: soroll }, uS: { value: new T.Vector2(W2, L2) }, uD: { value: new T.Vector2(1 / mw, 1 / mh) }, uE: { value: new T.Vector4(cd, sd, 0, 0) }, uV: { value: op.verd ? 1 : 0 } };
  const GRADUA = 'vec3 gradua(vec3 c){ float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.28); c = pow(max(c, 0.0), vec3(.88)) * 1.32; return c * vec3(1.0, 1.03, .92); }';
  const mat = reg(new T.MeshStandardMaterial({ map: prop.tex, roughness: 0.95, metalness: 0, envMapIntensity: 0.7 }));
  mat.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, U);
    q.vertexShader = 'attribute vec2 aA; attribute vec4 aP; varying vec2 vA; varying vec4 vP; varying vec3 vW;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aA; vP = aP; vW = position;');
    q.fragmentShader = `uniform sampler2D uM, uK, uN; uniform vec2 uS, uD; uniform vec4 uE; uniform float uV; varying vec2 vA; varying vec4 vP; varying vec3 vW; vec4 gM, gK; float gF, gB; ${GRADUA}\n` + q.fragmentShader
      .replace('#include <map_fragment>', /* glsl */ `
        gM = texture2D(uM, vA); gK = texture2D(uK, vA); float dd = length(vViewPosition); gF = smoothstep(170.0, 14.0, dd);
        vec2 al = vA * uS; vec4 n0 = texture2D(uN, vW.xz * 0.47), n1 = texture2D(uN, vW.xz * 0.083), n2 = texture2D(uN, vW.xz * 0.0119);
        vec3 orto = gradua(texture2D(map, vMapUv).rgb); float gra = mix(1.0, 0.52 + 0.96 * n0.r, gF * 0.8), clap = 0.86 + 0.28 * n2.g;
        vec3 col = orto * gra * (0.93 + 0.14 * n1.a);
        // Rough: una mica més dens i menys pla que la foto
        float verd = smoothstep(0.0, 0.09, orto.g - max(orto.r * 0.93, orto.b)); verd = max(verd, uV * 1.7 * smoothstep(0.42, 0.26, dot(orto, vec3(.33)))); col = mix(col, vec3(0.115, 0.185, 0.045) * gra * (0.55 + 0.9 * n1.a) * clap * 1.15, 0.42 * verd * gF);
        // Carrer: segat a franges, seguint el forat
        float fr = smoothstep(-0.22, 0.22, sin((al.x + al.y * 0.16) * 0.4488)), seg = 0.88 + 0.24 * fr; vec3 carrer = vec3(0.168, 0.295, 0.066) * seg * (0.86 + 0.28 * n1.a) * mix(1.0, 0.78 + 0.44 * n0.r, gF) * clap;
        col = mix(col, mix(col * vec3(0.95, 1.06, 0.86), carrer, 0.72), gM.r);
        col = mix(col, vec3(0.185, 0.325, 0.078) * (0.93 + 0.14 * step(0.5, fract(al.y / 3.2))) * (0.9 + 0.2 * n1.a) * mix(1.0, 0.84 + 0.32 * n0.r, gF), gK.b * 0.8);
        // Green: el més fi i llis, segat en dues direccions
        vec2 q2 = abs(fract(al / 3.6) - 0.5); float esc = (step(q2.x, 0.25) + step(q2.y, 0.25)) * 0.5; col = mix(col, vec3(0.215, 0.385, 0.098) * (0.93 + 0.13 * esc) * (0.95 + 0.1 * n1.a) * mix(1.0, 0.92 + 0.16 * n0.r, gF), smoothstep(0.35, 0.75, gM.g) * 0.94);
        // Sorra rasclada
        gB = smoothstep(0.35, 0.65, gM.b); float ras = texture2D(uN, vec2(vW.x * uE.x + vW.z * uE.y, vW.z * uE.x - vW.x * uE.y) * 0.11).b; col = mix(col, vec3(0.80, 0.69, 0.50) * (0.88 + 0.16 * mix(0.5, ras, gF)) * (0.93 + 0.14 * n0.r), gB * 0.96);
        // Llavi del búnquer i ombra sota els arbres
        float llavi = smoothstep(0.12, 0.45, gK.g) * (1.0 - gB); col *= 1.0 - 0.34 * llavi; col *= 1.0 - 0.52 * smoothstep(0.0, 0.8, gK.r) * (1.0 - gB * 0.6);
        col = mix(col, vP.rgb, vP.a * 0.72);
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        { float bx = texture2D(uK, vA + vec2(uD.x * 1.5, 0.0)).g - texture2D(uK, vA - vec2(uD.x * 1.5, 0.0)).g, by = texture2D(uK, vA + vec2(0.0, uD.y * 1.5)).g - texture2D(uK, vA - vec2(0.0, uD.y * 1.5)).g;
          vec2 e = vec2(0.02, 0.0); float a0 = texture2D(uN, vW.xz * 0.47).r; vec2 gr = vec2(texture2D(uN, vW.xz * 0.47 + e.xy).r - a0, texture2D(uN, vW.xz * 0.47 + e.yx).r - a0) * gF * mix(1.0, 0.25, gM.g);
          vec2 nl = vec2(bx, -by) * 1.9, nw = vec2(nl.x * uE.x + -nl.y * uE.y, nl.x * uE.y + nl.y * uE.x);
          normal = normalize(normal + (viewMatrix * vec4(nw.x - gr.x * 0.7, 0.0, nw.y - gr.y * 0.7, 0.0)).xyz); }`);
  };
  const terra = new T.Mesh(g, mat); terra.receiveShadow = true; s.add(terra);

  // Tot el camp al voltant, amb menys detall, i un pla que es fon amb la calitja
  const R = relleu.terreny, F = fluix ? 70 : 120, gl = reg(new T.BufferGeometry()), lp: Punt[] = [], LI: number[] = [], LP = new Float32Array((F + 1) ** 2 * 3), LU = new Float32Array((F + 1) ** 2 * 2);
  for (let j = 0; j <= F; j++) for (let i = 0; i <= F; i++) lp.push({ lat: R.lat + ((j / F) * 0.998 + 0.001) * (R.ny - 1) * R.dlat, lng: R.lng + ((i / F) * 0.998 + 0.001) * (R.nx - 1) * R.dlng });
  const lluny = mosaic([lp[0]!, lp.at(-1)!], 16, 2048, avisa); llença.push({ dispose: lluny.llenca });
  lp.forEach((p, i) => { const q = local(p); LP[i * 3] = q.x; LP[i * 3 + 2] = q.z; LU.set(lluny.uv(p), i * 2); }); for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { const a = j * (F + 1) + i; LI.push(a, a + 1, a + F + 1, a + 1, a + F + 2, a + F + 1); }
  gl.setAttribute('position', new T.BufferAttribute(LP, 3)); gl.setAttribute('uv', new T.BufferAttribute(LU, 2)); gl.setIndex(LI);
  const ml = reg(new T.MeshStandardMaterial({ map: lluny.tex, roughness: 1, envMapIntensity: 0.7 })); ml.onBeforeCompile = (q) => { q.fragmentShader = GRADUA + '\n' + q.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = gradua(texture2D(map, vMapUv).rgb);'); };
  s.add(new T.Mesh(gl, ml));
  // Més enllà del relleu, l'ortofoto de la comarca sobre l'alçada de la vora
  const EX = 4200, H = 60, gp0 = reg(new T.BufferGeometry()), hp: Punt[] = [], HP = new Float32Array((H + 1) ** 2 * 3), HU = new Float32Array((H + 1) ** 2 * 2), HI: number[] = [], centreR = local({ lat: R.lat + (R.ny / 2) * R.dlat, lng: R.lng + (R.nx / 2) * R.dlng });
  for (let j = 0; j <= H; j++) for (let i = 0; i <= H; i++) { const u = (i / H) * 2 - 1, v = (j / H) * 2 - 1, k = (t: number) => Math.sign(t) * Math.abs(t) ** 1.7 * EX, x = centreR.x + k(u), z = centreR.z - k(v); HP[hp.length * 3] = x; HP[hp.length * 3 + 2] = z; hp.push(punt(x, -z)); if (i < H && j < H) { const a = j * (H + 1) + i; HI.push(a, a + 1, a + H + 1, a + 1, a + H + 2, a + H + 1); } }
  const ampla = mosaic([hp[0]!, hp.at(-1)!], 14, 1536, avisa); llença.push({ dispose: ampla.llenca }); hp.forEach((p, i) => HU.set(ampla.uv(p), i * 2));
  gp0.setAttribute('position', new T.BufferAttribute(HP, 3)); gp0.setAttribute('uv', new T.BufferAttribute(HU, 2)); gp0.setIndex(HI);
  const mp0 = reg(new T.MeshStandardMaterial({ map: ampla.tex, roughness: 1, envMapIntensity: 0.7 })); mp0.onBeforeCompile = ml.onBeforeCompile; s.add(new T.Mesh(gp0, mp0));
  /** Alçada fora del relleu: la del punt més proper que en té, cada cop més suau */
  const altVora = (p: Punt) => { const i = Math.max(2, Math.min(R.ny - 3, (p.lat - R.lat) / R.dlat)), j = Math.max(2, Math.min(R.nx - 3, (p.lng - R.lng) / R.dlng)), q = { lat: R.lat + i * R.dlat, lng: R.lng + j * R.dlng }, z = alcada(relleu, q); return { z: z === null ? null : (z - base) * exag, dins: Math.min((p.lat - R.lat) / R.dlat, (p.lng - R.lng) / R.dlng, R.ny - 1 - (p.lat - R.lat) / R.dlat, R.nx - 1 - (p.lng - R.lng) / R.dlng) }; };

  // Aigua amb reflex del cel
  const na = reg(normalAigua()), ma = reg(new T.MeshStandardMaterial({ color: '#16343a', roughness: 0.07, metalness: 0.05, normalMap: na, normalScale: new T.Vector2(0.32, 0.32), envMapIntensity: 1.5 }));
  ma.onBeforeCompile = (q) => { q.uniforms.uT = temps; q.fragmentShader = 'uniform float uT;\n' + q.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 a1 = texture2D(normalMap, vNormalMapUv + vec2(uT * .012, uT * .007)).xyz * 2. - 1., a2 = texture2D(normalMap, vNormalMapUv * 2.3 - vec2(uT * .009, -uT * .013)).xyz * 2. - 1.; vec3 aw = normalize(vec3((a1.xy + a2.xy) * normalScale, 1.)); normal = normalize((viewMatrix * vec4(aw.x, aw.z, aw.y, 0.)).xyz);'); };
  const llacs = cont.filter((c) => c.t === 'a').map((c) => { const G = reg(new T.ShapeGeometry(new T.Shape(c.l.map((q) => { const e = de(q.x, q.y); return new T.Vector2(e.e, e.n); })))); G.rotateX(-Math.PI / 2); const p = G.attributes.position!, u = G.attributes.uv!; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 14, p.getZ(i) / 14); const m = new T.Mesh(G, ma); m.receiveShadow = true; s.add(m); return { m, l: c.l }; });

  // Arbres del LiDAR: els del forat sencers, la resta del camp amb menys fulla
  const sobre = (a: Arbre) => d.contorns.some((c) => (c.t === 'g' || c.t === 't' || c.t === 'b') && dinsDe(c.p, a)), lloc = (a: (typeof arbRect)[number], i: number): Lloc & { a: Arbre } => ({ x: a.x, y: 0, z: a.z, alt: Math.min(26, a.a.alt), llavor: i * 37 + 11, a: a.a });
  const dedins = arbRect.filter((a) => Math.abs(a.c) < costat - 3 && a.l > -abans + 3 && a.l < llarg + despres - 3 && !sobre(a.a)).map(lloc), defora = arbRect.filter((a) => !(Math.abs(a.c) < costat - 3 && a.l > -abans + 3 && a.l < llarg + despres - 3)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, fluix ? 500 : 3200).map(lloc);
  const cSol = new T.Color(P0.sol).multiplyScalar(P0.llum / 4.1), bosc = creaArbres(dedins, temps, fluix ? 0.6 : 1, cSol), fons = creaArbres(defora, temps, 0.42, cSol); fons.grup.traverse((x) => { x.castShadow = false; }); s.add(bosc.grup, fons.grup); llença.push({ dispose: bosc.llenca }, { dispose: fons.llenca });

  // Herba alta prop del tee, fora del que és segat i només on l'ortofoto és verda
  let herba: T.InstancedMesh | null = null; const tufs: { x: number; z: number; p: Punt; k: number }[] = [];
  const posaHerba = () => { if (!herba) return; const m = new T.Matrix4(), q = new T.Quaternion(); tufs.forEach((t, i) => { const e = 0.13 + t.k * 0.2; herba!.setMatrixAt(i, m.compose(V(t.x, alt(t.p) - 0.02, t.z), q.setFromAxisAngle(V(0, 1, 0), t.k * 40), V(e * 1.9, e, e * 1.9))); }); herba.instanceMatrix.needsUpdate = true; };
  const sembra = () => {
    const q = atzar(77), x = prop.cv.getContext('2d')!, w = prop.cv.width, h = prop.cv.height; let D: Uint8ClampedArray; try { D = x.getImageData(0, 0, w, h).data; } catch { return; }
    for (let i = 0; i < 90000 && tufs.length < 16000; i++) {
      const c = (q() - 0.5) * 110, l = -22 + q() ** 1.4 * 120; if (Math.hypot(c, l) < 6 || cont.some((k) => k.t !== 'a' && c > k.x0 - 2 && c < k.x1 + 2 && l > k.y0 - 2 && l < k.y1 + 2 && (dins(k.l, c, l) || vora({ x: c, y: l }, k.l) < 1.4))) continue;
      const e = de(c, l), p = punt(e.e, e.n), [u, v] = prop.uv(p), o4 = (Math.floor((1 - v) * h) * w + Math.floor(u * w)) * 4, R0 = D[o4]!, G0 = D[o4 + 1]!, B0 = D[o4 + 2]!; if (!(G0 > R0 * 0.99 && G0 > B0 * 1.12 && G0 < 150)) continue; tufs.push({ x: e.e, z: -e.n, p, k: q() });
    }
    const G = reg(new T.BufferGeometry()), a = [0, 1.05, 2.1].flatMap((t) => [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([x1, y1]) => [x1! * Math.cos(t), y1!, x1! * Math.sin(t), x1! + 0.5, y1!])); G.setAttribute('position', new T.Float32BufferAttribute(a.flatMap((v) => v.slice(0, 3)), 3)); G.setAttribute('uv', new T.Float32BufferAttribute(a.flatMap((v) => v.slice(3)), 2)); G.setAttribute('normal', new T.Float32BufferAttribute(a.flatMap(() => [0, 1, 0]), 3)); G.setIndex([0, 4, 8].flatMap((k) => [k, k + 1, k + 2, k, k + 2, k + 3]));
    const mh2 = reg(new T.MeshLambertMaterial({ map: reg(texturaHerba()), alphaTest: 0.35, side: T.DoubleSide })); mh2.onBeforeCompile = (s2) => { s2.fragmentShader = s2.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
    herba = new T.InstancedMesh(G, mh2, tufs.length); herba.receiveShadow = true; herba.frustumCulled = false; const co = new T.Color(); tufs.forEach((t, i) => herba!.setColorAt(i, co.setHSL(0.18 + t.k * 0.06, 0.48, 0.3 + ((t.k * 7) % 1) * 0.16))); s.add(herba); posaHerba();
  };

  // Bandera, marques del tee i línia de joc
  const extres = new T.Group(); s.add(extres);
  const blanc = reg(new T.MeshStandardMaterial({ color: '#fbfbf6', roughness: 0.4 })), roig = reg(new T.MeshStandardMaterial({ color: '#e5321d', roughness: 0.7, side: T.DoubleSide, emissive: '#5a0a04', emissiveIntensity: 0.6 })), forat = reg(new T.MeshBasicMaterial({ color: '#0d120c' })), marca = reg(new T.MeshStandardMaterial({ color: d.colorTee ?? '#f4c21c', roughness: 0.35 }));
  const gp = reg(new T.CylinderGeometry(0.018, 0.022, 2.4, 10).translate(0, 1.2, 0)), gb = reg(new T.PlaneGeometry(0.72, 0.46, 14, 4).translate(0.36, 2.14, 0)), gf = reg(new T.CircleGeometry(0.06, 20).rotateX(-Math.PI / 2)), gm = reg(new T.SphereGeometry(0.11, 20, 14)), bola = reg(new T.SphereGeometry(0.045, 16, 12));
  const ondes = Float32Array.from(gb.attributes.position!.array), bandera = new T.Group(); { const c = new T.Mesh(gb, roig), p = new T.Mesh(gp, blanc); c.castShadow = p.castShadow = true; const q = new T.Mesh(gf, forat); q.position.y = 0.03; bandera.add(p, c, q); }
  const mlin = reg(new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: temps }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float uT; void main(){ float c = abs(v.y - .5) * 2.; float a = (1. - smoothstep(.2, 1., c)) * .34 + (1. - smoothstep(.0, .25, c)) * .26; a *= smoothstep(0., .02, v.x) * (1. - smoothstep(.975, 1., v.x)); float p = smoothstep(.93, 1., sin(v.x * 40. - uT * 2.4) * .5 + .5); gl_FragColor = vec4(mix(vec3(.80, .95, .36), vec3(1.), p * .7), a * (.72 + .5 * p)); }' }));
  let lin: T.BufferGeometry | null = null, pendents = false;
  const corba = new T.CatmullRomCurve3(linia.map((p) => { const q = local(p); return V(q.x, 0, q.z); }), false, 'centripetal'), alPla = (v: { x: number; z: number }): Punt => punt(v.x, -v.z), altCam = (v: { x: number; z: number }) => alt(alPla(v));
  const taula = new Float32Array(nodes.length);
  function alca() {
    nodes.forEach((q, i) => { taula[i] = alt(q.p); P[i * 3 + 1] = taula[i]! + enfonsa(q.c, q.l); });
    nodes.forEach((q, i) => { const c = pendents ? (() => { const a = alcada(relleu, avanca(q.p, 0, 4)), b = alcada(relleu, avanca(q.p, 180, 4)), e = alcada(relleu, avanca(q.p, 90, 4)), w = alcada(relleu, avanca(q.p, 270, 4)); return a !== null && b !== null && e !== null && w !== null ? colorPendent((Math.hypot(a - b, e - w) / 8) * 100) : null; })() : null, k = c ? new T.Color(c) : null; C.set(k ? [k.r, k.g, k.b, 1] : [0, 0, 0, 0], i * 4); });
    g.attributes.position!.needsUpdate = g.attributes.aP!.needsUpdate = true; g.computeVertexNormals();
    let suma = 0; lp.forEach((p, i) => { const q = cl(LP[i * 3]!, -LP[i * 3 + 2]!), z = alt(p), m = Math.min(costat - Math.abs(q.c), q.l + abans, llarg + despres - q.l); LP[i * 3 + 1] = z - (m > 0 ? 1.2 + Math.min(8, m * 0.25) : 0); suma += z; }); gl.attributes.position!.needsUpdate = true; gl.computeVertexNormals(); const mitjana = suma / lp.length; hp.forEach((p, i) => { const v = altVora(p); HP[i * 3 + 1] = (v.z ?? mitjana) - (v.dins > 0 ? 6 + Math.min(30, v.dins * 0.6) : 1.5); }); gp0.attributes.position!.needsUpdate = true; gp0.computeVertexNormals();
    for (const { m, l } of llacs) { const h = l.map((q) => { const e = de(q.x, q.y); return alt(punt(e.e, e.n)); }).sort((a, b) => a - b); m.position.y = h[Math.floor(h.length * 0.15)]! - 0.25; }
    dedins.forEach((x) => { x.y = alt(x.a); }); defora.forEach((x) => { x.y = alt(x.a); }); bosc.posa((l) => l.y, (l) => amagats.has(l)); fons.posa((l) => l.y);
    posaHerba();
    extres.clear();
    if (pos.centre) { const c = local(pos.centre); bandera.position.set(c.x, alt(pos.centre), c.z); extres.add(bandera); }
    if (op.ambLinia !== false) for (const c of [-2.6, 2.6]) { const e = de(c, 1.2), m = new T.Mesh(gm, marca); m.position.set(e.e, alt(punt(e.e, e.n)) + 0.08, -e.n); m.castShadow = true; extres.add(m); }
    if (op.ambLinia !== false) { const b = new T.Mesh(bola, blanc); b.position.set(0, alt(o) + 0.08, 0); extres.add(b); }
    lin?.dispose(); lin = null;
    if (op.ambLinia !== false) {
      const n = 120, Q: number[] = [], u: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const c = corba.getPointAt(i / n), t = corba.getTangentAt(i / n), w = 0.6; for (const k of [-1, 1]) { const x = c.x - t.z * w * k, z = c.z + t.x * w * k; Q.push(x, altCam({ x, z }) + 0.35, z); u.push(i / n, (k + 1) / 2); } if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      lin = new T.BufferGeometry(); lin.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); lin.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); lin.setIndex(ix); const m = new T.Mesh(lin, mlin); m.renderOrder = 4; m.frustumCulled = false; extres.add(m);
    }
    posaOmbra();
  }
  function posaOmbra() {
    const mig = corba.getPointAt(0.5), y = altCam(mig), M = llarg / 2 + 130; sol.target.position.set(mig.x, y, mig.z); sol.position.copy(sol.target.position).addScaledVector(dSol, 700); Object.assign(sol.shadow.camera, { left: -M, right: M, top: M, bottom: -M, near: 100, far: 1500 }); sol.shadow.camera.updateProjectionMatrix(); sol.shadow.mapSize.setScalar(fluix ? 1024 : 3072); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.5; sol.shadow.intensity = 0.86; r.shadowMap.needsUpdate = true;
  }
  /** Els arbres que taparien la càmera s'amaguen mentre hi passa per sobre */
  const amagats = new Set<Lloc>();
  function aparta() { let canvi = false; const mc = cam.getWorldDirection(V()), baixa = mc.y > -0.35; mc.setY(0).normalize(); for (const l of dedins) { const dx = l.x - cam.position.x, dz = l.z - cam.position.z, k = dx * mc.x + dz * mc.z, davant = baixa && k > 0 && k < 75 && Math.abs(dx * mc.z - dz * mc.x) < 2 + k * 0.1 + l.alt * 0.25, prop = (Math.hypot(l.x - cam.position.x, l.z - cam.position.z) < 9 + l.alt * 0.5 || davant) && l.y + l.alt > cam.position.y - (davant ? 1 : 6); if (prop !== amagats.has(l)) { canvi = true; if (prop) amagats.add(l); else amagats.delete(l); } } if (canvi) bosc.posa((l) => l.y, (l) => amagats.has(l)); }
  alca();
  const ambBandera = () => { const D = cam.position.distanceTo(bandera.position); bandera.scale.setScalar(Math.max(1, Math.min(5.5, D / 62))); const p = gb.attributes.position!; for (let i = 0; i < p.count; i++) { const x = ondes[i * 3]!; p.setZ(i, Math.sin(x * 8 - temps.value * 6) * 0.07 * x * 1.6); } p.needsUpdate = true; bandera.children[1]!.rotation.y = az + 1.2; };
  const dibuixa = (com?: () => void) => { aparta(); ambBandera(); if (com) com(); else r.render(s, cam); };
  /** Ombres fines al voltant d'un punt, per als primers plans; sense punt, les de tot el forat */
  const ombraA = (p: T.Vector3 | null, radi = 9) => { if (!p) { r.shadowMap.autoUpdate = false; posaOmbra(); return; } sol.target.position.copy(p); sol.target.updateMatrixWorld(); sol.position.copy(p).addScaledVector(dSol, 120); Object.assign(sol.shadow.camera, { left: -radi, right: radi, top: radi, bottom: -radi, near: 20, far: 260 }); sol.shadow.camera.updateProjectionMatrix(); sol.shadow.normalBias = 0.015; sol.shadow.bias = -0.0003; sol.shadow.intensity = 0.92; r.shadowMap.autoUpdate = true; r.shadowMap.needsUpdate = true; };
  const gespa = (p: T.Vector3, radi: number, n: number) => creaGespa(s, altCam, p, radi, n);

  /** Vol: t de 0 a 1. Surt de darrere del tee, segueix la línia i acaba girant al voltant del green. */
  function vola(t: number) {
    const u = t < 0.8 ? t / 0.8 : 1, f = Math.max(0, (t - 0.8) / 0.2), e1 = u * u * (3 - 2 * u), L = corba.getLength(), ini = corba.getPointAt(0), tg = corba.getTangentAt(0), k = -34 + e1 * (L - 28), p = k < 0 ? ini.clone().addScaledVector(tg, k) : corba.getPointAt(Math.min(1, k / L));
    const mira = corba.getPointAt(Math.min(1, Math.max(0, (k + 80) / L))); mira.y = altCam(mira) + 2;
    const alçada = 7 + 21 * Math.sin(Math.min(1, e1 * 1.05) * Math.PI) ** 0.75 + 5 * e1; p.y = Math.max(altCam(p), altCam(mira) - 6) + alçada;
    if (f > 0) { const c = corba.getPointAt(1), a0 = Math.atan2(p.x - c.x, p.z - c.z), g1 = f * f * (3 - 2 * f), a = a0 + g1 * 1.25, D = 40; const q = V(c.x + Math.sin(a) * D, altCam(c) + 12 + 5 * g1, c.z + Math.cos(a) * D); p.lerp(q, Math.min(1, g1 * 1.5)); mira.lerp(V(c.x, altCam(c) + 1.5, c.z), Math.min(1, g1 * 2)); }
    cam.position.copy(p); cam.lookAt(mira); return Math.max(0, Math.min(llarg, k + 34));
  }
  /** Punts de vista fixos. Retorna on mira la càmera. */
  function vista(que: Pla = 'aeria'): { ull: T.Vector3; mira: T.Vector3 } {
    const a = V(sd, 0, -cd), m = corba.getPointAt(0.5), c = corba.getPointAt(1), asp = cam.aspect, tan = Math.tan((cam.fov * RAD) / 2);
    const y = (v: T.Vector3) => { v.y = altCam(v); return v; };
    if (que === 'zenital') { const D = Math.max((llarg / 2 + 42) / tan, 75 / tan / asp), t = y(m.clone()); return { ull: t.clone().addScaledVector(a, -D * 0.02).add(V(0, D, 0)), mira: t }; }
    if (que === 'tee') { const u = y(V().addScaledVector(a, -9)), t = corba.getPointAt(Math.min(1, 150 / corba.getLength())); return { ull: u.add(V(0, 3.4, 0)), mira: y(t).add(V(0, 5, 0)) }; }
    if (que === 'portada') { const u = y(V().addScaledVector(a, -8.5)), t = y(corba.getPointAt(Math.min(1, 130 / corba.getLength()))); return { ull: u.add(V(0, 2.5, 0)), mira: V(t.x, u.y + (t.y - u.y) * 0.4 - 1, t.z) }; }
    if (que === 'green') { const k = corba.getPointAt(Math.max(0, 1 - 46 / corba.getLength())); return { ull: y(k).setY(Math.max(k.y, altCam(c)) + 9), mira: y(c.clone()).add(V(0, 1, 0)) }; }
    const D = llarg * 0.56 + 95, t = y(corba.getPointAt(0.52)); return { ull: t.clone().addScaledVector(a, -D * 0.86).add(V(cd * D * 0.16, D * 0.44, sd * D * 0.16)), mira: t };
  }
  const posaCam = (v: { ull: T.Vector3; mira: T.Vector3 }) => { cam.position.copy(v.ull); cam.up.set(0, 1, 0); cam.lookAt(v.mira); return v.mira; };
  return {
    r, s, cam, temps, dibuixa, ombraA, gespa, vola, vista, posaCam, llarg, dir, linia, altCam, llest: Promise.all([prop.tot, lluny.tot, ampla.tot, r.compileAsync(s, cam).catch(() => {})]).then(() => { if (op.ambHerba && !fluix && !mort && prop.arribades()) sembra(); return prop.arribades(); }),
    /** El centre de la vista no surt del forat i el que l'envolta */ dins(p: { x: number; z: number }) { const q = cl(p.x, -p.z), M = 140, c = Math.max(-costat - M, Math.min(costat + M, q.c)), l = Math.max(-abans - M, Math.min(llarg + despres + M, q.l)); if (c === q.c && l === q.l) return p; const k = de(c, l); return { x: k.e, z: -k.n }; },
    exagera(k: number) { exag = k; alca(); }, ambPendents(v: boolean) { pendents = v; alca(); },
    mida(wp: number, hp: number, dens = Math.min(fluix ? 1.25 : 2, devicePixelRatio)) { r.setPixelRatio(dens); r.setSize(wp, hp, false); cam.aspect = wp / hp; cam.fov = wp > hp ? 44 : 54; cam.updateProjectionMatrix(); },
    llenca() { mort = true; lin?.dispose(); herba?.dispose(); llença.forEach((q) => q.dispose()); sol.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
export type EscenaForat = ReturnType<typeof creaForat>;
