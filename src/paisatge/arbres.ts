import * as T from 'three';
import { atzar, texturaFulles } from './textures';

export type Lloc = { x: number; y: number; z: number; alt: number; llavor: number };
type Especie = { u: 0 | 1; poms: number; forma: (r: () => number) => [number, number, number]; pom: number; tronc: number; h: number; s: number; l: number };
/** Tres siluetes del país: pi pinyer, arbre de capçada rodona i xiprer. Mides sobre un arbre d'alçada 1. */
const ESPECIES: Especie[] = [
  { u: 1, poms: 46, pom: 0.2, tronc: 0.55, h: 0.232, s: 0.46, l: 0.235, forma: (r) => { const a = r() * 6.283, d = Math.sqrt(r()) * 0.33; return [Math.cos(a) * d, 0.64 + 0.25 * (1 - (d / 0.36) ** 2) * r() + (r() - 0.5) * 0.1, Math.sin(a) * d]; } },
  { u: 0, poms: 48, pom: 0.21, tronc: 0.34, h: 0.247, s: 0.5, l: 0.265, forma: (r) => { const a = r() * 6.283, b = Math.acos(1 - 1.75 * r()), k = 0.62 + 0.38 * r(); return [Math.sin(b) * Math.cos(a) * 0.27 * k, 0.6 + Math.cos(b) * 0.29 * k, Math.sin(b) * Math.sin(a) * 0.27 * k]; } },
  { u: 0, poms: 30, pom: 0.135, tronc: 0.1, h: 0.27, s: 0.36, l: 0.16, forma: (r) => { const t = r(), a = r() * 6.283, d = 0.085 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.01; return [Math.cos(a) * d, 0.12 + t * 0.8, Math.sin(a) * d]; } },
];
function capcada(e: Especie, poms: number, llavor: number) {
  const r = atzar(llavor), P: number[] = [], N: number[] = [], UV: number[] = [], C: number[] = [], I: number[] = [], centre = new T.Vector3(0, e.u ? 0.68 : 0.55, 0), q = new T.Quaternion(), v = new T.Vector3(), n = new T.Vector3();
  for (let k = 0; k < poms; k++) {
    const [x, y, z] = e.forma(r), p = new T.Vector3(x, y, z), fora = p.clone().sub(centre), s = e.pom * (0.8 + 0.45 * r());
    // Cada pom mira cap enfora, girat a l'atzar: es veu ple des de qualsevol angle
    const mira = fora.clone().normalize().lerp(new T.Vector3(r() - 0.5, r() * 0.9, r() - 0.5).normalize(), 0.5).normalize(); q.setFromUnitVectors(new T.Vector3(0, 0, 1), mira).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), e.u ? (r() - 0.5) * 0.9 : r() * 6.283));
    const o = P.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      v.set((a * s) / 2, (b * s) / 2, 0).applyQuaternion(q).add(p); P.push(v.x, v.y, v.z); n.copy(v).sub(centre); n.y = n.y * 1.1 + 0.12; n.normalize(); N.push(n.x, n.y, n.z);
      UV.push((e.u + (a + 1) / 2) / 2, (b + 1) / 2);
      // Més fosc per dins i per sota: oclusió ambiental feta a mà
      const fosc = T.MathUtils.clamp(0.42 + 0.95 * Math.min(1, v.distanceTo(centre) / 0.36) * (0.55 + 0.45 * T.MathUtils.smoothstep(v.y, e.u ? 0.6 : 0.25, 0.9)), 0.36, 1.12); C.push(fosc, fosc, fosc);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
/** Bosc instanciat. `temps` mou les fulles amb el vent. */
export function creaArbres(llocs: Lloc[], temps: { value: number }, densitat = 1, sol = new T.Color('#ffffff')) {
  const grup = new T.Group(), fulles = texturaFulles(), llenca: { dispose(): void }[] = [fulles];
  const mat = new T.MeshLambertMaterial({ map: fulles, vertexColors: true, alphaTest: 0.42, side: T.DoubleSide }), escorca = new T.MeshStandardMaterial({ color: '#6b5341', roughness: 1 }); llenca.push(mat, escorca);
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = temps; s.uniforms.uSol = { value: sol };
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 oi = vec3(instanceMatrix[3]); float ve = sin(uT * 1.3 + oi.x * 0.11 + oi.z * 0.07) * 0.6 + sin(uT * 2.9 + position.x * 9.0 + oi.x) * 0.25; transformed.x += ve * 0.012 * position.y; transformed.z += ve * 0.007 * position.y;');
    // Les dues cares comparteixen normal, i la llum que travessa la fulla
    // De lluny la textura es redueix i les fulles perdrien cos: es compensa segons quant s'ha reduït
    s.fragmentShader = 'uniform vec3 uSol;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 px = dFdx(vMapUv) * vec2(1024., 512.), py = dFdy(vMapUv) * vec2(1024., 512.); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(px, px), dot(py, py)))) * .22; }').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.34, 0.33, 0.08) * uSol;\n#include <opaque_fragment>');
  };
  const per: Lloc[][] = ESPECIES.map(() => []);
  for (const l of llocs) { const v = l.llavor % 100; per[l.alt < 6 ? 1 : v < 42 ? 0 : v < 93 ? 1 : 2]!.push(l); }
  const m = new T.Matrix4(), q = new T.Quaternion(), dalt = new T.Vector3(0, 1, 0), col = new T.Color();
  const parts: { copa: T.InstancedMesh; tronc: T.InstancedMesh; l: Lloc[]; e: Especie }[] = [];
  ESPECIES.forEach((e, k) => {
    const l = per[k]!; if (!l.length) return;
    const g = capcada(e, Math.round(e.poms * densitat), 5 + k), t = new T.CylinderGeometry(0.012, 0.024, 1, 6, 1, true).translate(0, 0.5, 0); llenca.push(g, t);
    const copa = new T.InstancedMesh(g, mat, l.length), tronc = new T.InstancedMesh(t, escorca, l.length); copa.frustumCulled = tronc.frustumCulled = false; copa.castShadow = tronc.castShadow = true; copa.receiveShadow = true;
    l.forEach((x, i) => { const v = (x.llavor * 0.618) % 1, w = (x.llavor * 0.377) % 1; copa.setColorAt(i, col.setHSL(e.h + (v - 0.5) * 0.045, e.s + (w - 0.5) * 0.16, (e.l + (v - 0.5) * 0.08) * 2.15)); });
    grup.add(copa, tronc); parts.push({ copa, tronc, l, e });
  });
  const posa = (alt: (l: Lloc) => number, amaga?: (l: Lloc) => boolean) => {
    for (const { copa, tronc, l, e } of parts) {
      l.forEach((x, i) => { const f = amaga?.(x) ? 0 : 1, y = alt(x), w = ((x.llavor * 0.271) % 1) * 0.3 + 0.85, a = x.alt * f; q.setFromAxisAngle(dalt, x.llavor); copa.setMatrixAt(i, m.compose(new T.Vector3(x.x, y - 0.15, x.z), q, new T.Vector3(a * w, a, a * w))); tronc.setMatrixAt(i, m.compose(new T.Vector3(x.x, y - 0.3, x.z), q, new T.Vector3(a * 1.1, a * (e.tronc + 0.14), a * 1.1))); });
      copa.instanceMatrix.needsUpdate = tronc.instanceMatrix.needsUpdate = true;
    }
  };
  return { grup, posa, llenca: () => { parts.forEach((p) => { p.copa.dispose(); p.tronc.dispose(); }); llenca.forEach((x) => x.dispose()); } };
}
