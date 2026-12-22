import * as T from 'three';
import { carregaFigura, type Figura } from './dades';
import type { Avatar } from '../tipus';

export type Cos = { grup: T.Group; ossos: Record<string, T.Bone>; repos: Record<string, T.Vector3>; f: Figura; llenca: () => void };

/** Textura petita feta a mida: trama de teixit o metxes de cabell. */
function trama(tipus: 'pique' | 'sarja' | 'metxes'): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!; x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  if (tipus === 'pique') for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const g = x.createRadialGradient(i * 8 + 4 + (j % 2) * 4, j * 8 + 4, 0.5, i * 8 + 4 + (j % 2) * 4, j * 8 + 4, 4.5); g.addColorStop(0, '#404040'); g.addColorStop(1, '#a8a8a8'); x.fillStyle = g; x.fillRect(i * 8 + (j % 2) * 4, j * 8, 8, 8); }
  if (tipus === 'sarja') { x.strokeStyle = '#b0b0b0'; x.lineWidth = 2; for (let i = -128; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 128); x.lineTo(i + 128, 0); x.stroke(); } }
  if (tipus === 'metxes') { let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { const v = Math.round(70 + r() * 130); x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 0.6 + r() * 1.8; const px = r() * 128; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + r() * 8 - 4, 40, px + r() * 8 - 4, 90, px, 128); x.stroke(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export async function creaCos(a: Avatar): Promise<Cos> {
  const amb = a.barret !== 'cap';
  // Sota la gorra el cabell va rapat; els llargs hi afegeixen la part que penja
  const penja = a.cabell === 'llarg' || a.cabell === 'cua', cabell = new Set(a.cabell === 'cap' ? [] : [amb ? 'cab_rapat' : penja ? 'cab_base' : `cab_${a.cabell}`, ...(penja ? [`cab_${a.cabell}`] : [])]);
  const fora = new Set(['guantL', 'guantR']);
  const f = await carregaFigura(a.sexe, a.pes, a.muscul, (n) => (n.startsWith('cab_') ? cabell.has(n) : n.startsWith('barba_') ? n === `barba_${a.barba}` : fora.has(n) ? n === 'guantL' && a.guant : true));
  const vinil = true, grup = new T.Group(), llença: { dispose(): void }[] = [];
  const reg = <X extends { dispose(): void }>(x: X) => { llença.push(x); return x; };
  const os: T.Bone[] = f.ossos.map((n, i) => { const b = new T.Bone(); b.name = n; const p = f.meta.j[i]!, q = f.pare[i]! < 0 ? [0, 0, 0] : f.meta.j[f.pare[i]!]!; b.position.set(p[0] - q[0]!, p[1] - q[1]!, p[2] - q[2]!); return b; });
  os.forEach((b, i) => { const p = f.pare[i]!; if (p >= 0) os[p]!.add(b); });
  grup.add(os[0]!); grup.updateMatrixWorld(true);
  const esq = new T.Skeleton(os); reg(esq);
  const mat = (color: string, o: T.MeshPhysicalMaterialParameters = {}) => reg(new T.MeshPhysicalMaterial({ color, roughness: vinil ? 0.42 : 0.82, ...(vinil ? { clearcoat: 0.55, clearcoatRoughness: 0.28 } : {}), ...o }));
  const tex = (t: 'pique' | 'sarja' | 'metxes', rep: number) => { const x = reg(trama(t)); x.repeat.set(rep, rep); return x; };
  const pell = mat(a.pell, vinil ? { roughness: 0.5, clearcoat: 0.25 } : { roughness: 0.56, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new T.Color('#ff9a7a') });
  const barba = new T.Color(a.colorCabell), ombra = a.barba === 'ombra' ? 0.5 : a.barba === 'cap' ? 0 : 0.35;
  pell.onBeforeCompile = (s) => {
    s.uniforms.uBarba = { value: barba }; s.uniforms.uOmbra = { value: ombra };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; uniform vec3 uBarba; uniform float uOmbra;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.56, 0.54), vTint.r * ${a.sexe === 'd' ? '0.95' : '0.55'});
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 0.80, 0.76), vTint.g * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, uBarba, 0.75), vTint.b * uOmbra);`);
  };
  pell.customProgramCacheKey = () => `pell-${a.sexe}`;
  const cab = mat(a.colorCabell, { roughness: vinil ? 0.45 : 0.62, bumpMap: tex('metxes', 0.9), bumpScale: vinil ? 1.2 : 2.6, sheen: 0.4, sheenColor: new T.Color(a.colorCabell).lerp(new T.Color('#fff'), 0.35), sheenRoughness: 0.4, side: T.DoubleSide });
  const roba = (c: string, t: 'pique' | 'sarja', rep: number) => mat(c, { side: T.DoubleSide, bumpMap: tex(t, rep), bumpScale: vinil ? 0.15 : t === 'pique' ? 0.45 : 0.35, ...(vinil ? { clearcoat: 0.2, roughness: 0.55 } : { sheen: 0.5, sheenRoughness: 0.6, sheenColor: new T.Color(c).lerp(new T.Color('#fff'), 0.4) }) });
  const polo = roba(a.colors.polo, 'pique', 3.2), coll = roba(a.colors.coll, 'pique', 3.2), pant = roba(a.colors.pantalo, 'sarja', 3), sab = mat(a.colors.sabata, { roughness: 0.4, clearcoat: 0.35, side: T.DoubleSide }), sola = mat(a.colors.sola, { roughness: 0.6 }), guant = mat(a.colors.guant, { roughness: 0.5, side: T.DoubleSide }), cint = mat(a.colors.cinturo, { roughness: 0.45, clearcoat: 0.3, side: T.DoubleSide });
  const M: Record<string, T.Material> = { pell, polo, coll, pantalo: pant, sabataL: sab, sabataR: sab, solaL: sola, solaR: sola, guantL: guant, cinturo: cint, celles: cab, pestanyes: mat('#1a1210', { roughness: 0.8, side: T.DoubleSide }) };
  for (const [n, g] of Object.entries(f.parts)) {
    const m = new T.SkinnedMesh(reg(g), M[n] ?? cab);
    m.bind(esq, new T.Matrix4()); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = n; grup.add(m);
  }
  const ossos = Object.fromEntries(os.map((b) => [b.name, b])), repos = Object.fromEntries(f.ossos.map((n, i) => [n, new T.Vector3(...f.meta.j[i]!)]));
  // Peces rígides: posicions de repòs convertides a l'espai de l'os
  const enganxa = (o: T.Object3D, on: string) => { o.position.sub(repos[on]!); ossos[on]!.add(o); o.traverse((x) => { if (x instanceof T.Mesh) { x.castShadow = true; reg(x.geometry); } }); };
  const { cap, ulls, botons, sivella } = f.meta, u = cap.u;
  const blanc = mat('#f6f3ee', { roughness: 0.22, clearcoat: 1 }), iris = mat(a.ulls, { roughness: 0.2, clearcoat: 1 }), nina = mat('#0b0908', { roughness: 0.15, clearcoat: 1 }), brill = reg(new T.MeshBasicMaterial({ color: '#fff' }));
  for (const e of ulls) {
    const g = new T.Group(), r = e.r * 1.0; g.position.set(...e.c);
    const casquet = (q: number, ang: number, m: T.Material) => { const x = new T.Mesh(new T.SphereGeometry(q, 24, 10, 0, Math.PI * 2, 0, ang), m); x.rotation.x = Math.PI / 2; return x; };
    g.add(new T.Mesh(new T.SphereGeometry(r, 24, 18), blanc), casquet(r * 1.012, vinil ? 0.66 : 0.52, iris), casquet(r * 1.02, vinil ? 0.36 : 0.24, nina));
    const b = casquet(r * 1.03, 0.09, brill); b.rotation.set(Math.PI / 2 - 0.25, 0, -0.22); g.add(b);
    enganxa(g, 'cap');
  }
  for (const b of botons) { const m = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.03, 16), mat('#f4f1ea', { roughness: 0.35 })); m.rotation.x = Math.PI / 2 - 0.25; m.position.set(...b); enganxa(m, 'col3'); }
  { const m = new T.Mesh(new T.TorusGeometry(0.15, 0.03, 8, 4), reg(new T.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.25 }))); m.rotation.z = Math.PI / 4; m.scale.set(1.15, 0.95, 1); m.position.set(sivella[0], sivella[1], sivella[2]); enganxa(m, 'arrel'); }
  if (a.barret !== 'cap') enganxa(barret(a, cap, mat), 'cap');
  if (a.ulleres !== 'cap') {
    const g = new T.Group(), sol = a.ulleres === 'sol', marc = mat(sol ? '#15181a' : '#2b2320', { roughness: 0.25, clearcoat: 1 }), vidre = mat(sol ? '#101614' : '#ffffff', { roughness: 0.05, clearcoat: 1, transparent: true, opacity: sol ? 0.86 : 0.14, side: T.DoubleSide });
    const w = Math.abs(ulls[0]!.c[0]), z = cap.ulls[2] + (vinil ? 0.24 : 0.2) * u, y = cap.ulls[1] - 0.02 * u, R = w * 0.86;
    for (const s of [1, -1]) {
      const forma = new T.Shape(), hx = R * 0.98, hy = R * (sol ? 0.74 : 0.68), c = R * 0.45; forma.moveTo(-hx + c, -hy); forma.lineTo(hx - c, -hy); forma.quadraticCurveTo(hx, -hy, hx, -hy + c); forma.lineTo(hx, hy - c); forma.quadraticCurveTo(hx, hy, hx - c, hy); forma.lineTo(-hx + c, hy); forma.quadraticCurveTo(-hx, hy, -hx, hy - c); forma.lineTo(-hx, -hy + c); forma.quadraticCurveTo(-hx, -hy, -hx + c, -hy);
      const punts = forma.getPoints(10).map((p) => new T.Vector3(p.x, p.y, 0)), p = new T.Group();
      p.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(punts.slice(0, -1), true), 64, 0.024 * u, 6, true), marc), new T.Mesh(new T.ShapeGeometry(forma, 8), vidre));
      p.position.set(s * w * 1.05, 0, 0); p.rotation.y = s * 0.16; g.add(p);
      const lat = cap.amp * 0.88, v = new T.CatmullRomCurve3([new T.Vector3(s * (w * 1.05 + hx * 0.98), hy * 0.45, -0.12 * u), new T.Vector3(s * lat * 0.98, hy * 0.4, -0.45 * u), new T.Vector3(s * lat, hy * 0.25, -1.0 * u), new T.Vector3(s * lat * 0.97, -hy * 0.6, -1.28 * u)]);
      g.add(new T.Mesh(new T.TubeGeometry(v, 24, 0.022 * u, 6), marc));
    }
    g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-w * 0.17, R * 0.12, 0.03 * u), new T.Vector3(0, R * 0.2, 0.06 * u), new T.Vector3(w * 0.17, R * 0.12, 0.03 * u)]), 10, 0.024 * u, 6), marc));
    g.position.set(0, y, z); enganxa(g, 'cap');
  }
  return { grup, ossos, repos, f, llenca: () => llença.forEach((x) => x.dispose()) };
}

function barret(a: Avatar, c: Figura['meta']['cap'], mat: (c: string, o?: T.MeshPhysicalMaterialParameters) => T.Material): T.Group {
  const g = new T.Group(), u = c.u, z0 = (c.davant + c.darrere) / 2 - 0.06 * u, y0 = c.ulls[1] + 0.34 * u;
  const rx = 0.815 * u, rz = (c.davant - c.darrere) / 2 + 0.035 * u, h = c.alt - y0 + 0.11 * u, tela = mat(a.colors.barret, { side: T.DoubleSide, roughness: 0.75 }), fosc = mat('#' + new T.Color(a.colors.barret).multiplyScalar(0.72).getHexString(), { roughness: 0.9 });
  const NX = 60, NY = a.barret === 'visera' ? 3 : 16, pos: number[] = [], idx: number[] = [];
  const caiguda = (t: number) => 0.13 * u * Math.sin(t); // més baixa al clatell que al front
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const t = (i / NX) * 2 * Math.PI, k = a.barret === 'visera' ? (j / NY) * 0.26 : j / NY, f = k * (Math.PI / 2), r = Math.cos(f) ** 0.7, panell = 1;
    pos.push(Math.cos(t) * rx * r * panell, Math.sin(f) ** 0.95 * h + (1 - k) * caiguda(t), Math.sin(t) * rz * r * panell);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = j * (NX + 1) + i; idx.push(p, p + NX + 1, p + 1, p + 1, p + NX + 1, p + NX + 2); }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); cg.setIndex(idx); cg.computeVertexNormals();
  g.add(new T.Mesh(cg, tela));
  if (a.barret === 'gorra') { const b = new T.Mesh(new T.SphereGeometry(0.06 * u, 12, 8), tela); b.scale.y = 0.6; b.position.y = h; g.add(b);
    // Costures dels sis panells
    for (let s = 0; s < 6; s++) { const t = (s / 6) * 2 * Math.PI + Math.PI / 6, l = Array.from({ length: 14 }, (_, j) => { const k = j / 13, f = k * (Math.PI / 2), r = Math.cos(f) ** 0.7; return new T.Vector3(Math.cos(t) * rx * r * 1.004, Math.sin(f) ** 0.95 * h * 1.004 + (1 - k) * caiguda(t), Math.sin(t) * rz * r * 1.004); }); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l), 24, 0.008 * u, 5), fosc)); const o = new T.Mesh(new T.TorusGeometry(0.03 * u, 0.011 * u, 6, 14), fosc), q = t + Math.PI / 6, r = Math.cos(0.95) ** 0.7; o.position.set(Math.cos(q) * rx * r * 1.01, Math.sin(0.95) ** 0.95 * h, Math.sin(q) * rz * r * 1.01); o.lookAt(o.position.clone().multiplyScalar(2)); g.add(o); }
  }
  // Visera: làmina corbada amb gruix
  const VP: number[] = [], VI: number[] = [], nx = 28, ny = 8, ll = 1.0 * u, am = 1.08;
  for (const s of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const q = (i / nx) * 2 - 1, t = Math.PI / 2 - q * am, k = j / ny, e = ll * k * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 3.2)) ;
    const x = Math.cos(t) * rx * 1.005 + Math.cos(t) * e * 0.10, z = Math.sin(t) * rz * 1.005 + e, y = caiguda(t) + 0.02 * u - 0.13 * u * (x / rx) ** 2 * k - 0.16 * e + (s ? -0.035 * u : 0);
    VP.push(x, y, z);
  }
  const n = (nx + 1) * (ny + 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; VI.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2, n + p, n + p + 1, n + p + nx + 1, n + p + 1, n + p + nx + 2, n + p + nx + 1); }
  for (let i = 0; i < nx; i++) { const p = ny * (nx + 1) + i; VI.push(p, n + p, p + 1, p + 1, n + p, n + p + 1); }
  const vg = new T.BufferGeometry(); vg.setAttribute('position', new T.Float32BufferAttribute(VP, 3)); vg.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((VP.length / 3) * 2), 2)); vg.setIndex(VI); vg.computeVertexNormals();
  g.add(new T.Mesh(vg, tela));
  g.position.set(0, y0, z0); g.rotation.x = -0.05;
  return g;
}
