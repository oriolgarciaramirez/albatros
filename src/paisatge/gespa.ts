import * as T from 'three';
import { atzar } from './textures';

const suau = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Fulles de gespa curta al voltant d'un punt: només per a la càmera de prop. Retorna com treure-les. */
export function creaGespa(s: T.Scene, altCam: (p: { x: number; z: number }) => number, p: T.Vector3, radi: number, n: number): () => void {
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.12, 0.62, 0.12, -0.12, 0.62, 0.12, 0.05, 1, 0.42], 3)); G.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); const M = new T.MeshStandardMaterial({ roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.6 }), x = new T.InstancedMesh(G, M, n), q = atzar(41), m = new T.Matrix4(), g4 = new T.Quaternion(), e = new T.Euler(), co = new T.Color();
  M.onBeforeCompile = (k) => { k.fragmentShader = k.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  for (let i = 0; i < n; i++) { const d = radi * Math.sqrt(q()), a = q() * 6.2832, X = p.x + Math.cos(a) * d, Z = p.z + Math.sin(a) * d, h = (0.022 + 0.026 * q()) * (1 - 0.75 * suau(radi * 0.65, radi, d)); m.compose(new T.Vector3(X, altCam({ x: X, z: Z }) - 0.004, Z), g4.setFromEuler(e.set((q() - 0.5) * 0.7, q() * 6.2832, (q() - 0.5) * 0.7)), new T.Vector3(0.0045 + 0.003 * q(), h, h)); x.setMatrixAt(i, m); const k = 0.75 + 0.55 * q(); x.setColorAt(i, co.setRGB(0.15 * k + 0.03 * q(), 0.29 * k, 0.065 * k)); }
  x.receiveShadow = true; x.frustumCulled = false; s.add(x); return () => { s.remove(x); x.dispose(); G.dispose(); M.dispose(); };
}
