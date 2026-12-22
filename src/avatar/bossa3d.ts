import * as T from 'three';

/** Els pals surten en ventall: el grip creua cap al costat contrari i el cap queda obert, perquè es vegin i es puguin tocar tots. Els llargs, al darrere. */
export function llocVentall(i: number, total: number): { p: T.Vector3; q: T.Quaternion } {
  const files = [Math.min(4, total), Math.min(4, Math.max(0, total - 4)), Math.min(3, Math.max(0, total - 8)), Math.max(0, total - 11)]; let f = 0, k = i; while (f < 3 && k >= files[f]!) k -= files[f++]!;
  const n = files[f]!, sx = n > 1 ? (k / (n - 1)) * 2 - 1 : 0, sz = f / 1.5 - 1, a = new T.Vector3(-0.55 * sx, 1.35, -0.3 * sz), b = new T.Vector3((f === 1 ? 0.86 : 1) * sx + (f === 1 ? 0.1 : 0), 8.4, 0.8 * sz), y = a.clone().sub(b).normalize(), x = new T.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize();
  return { p: a, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))) };
}
export type Bossa3D = { grup: T.Group; llenca: () => void };
const RX = 1.3, RZ = 1.08, H = 8.4;
const contorn = (t: number, k = 1, e = 0.72): [number, number] => [Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e * RX * k, Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e * RZ * k];
function tub(perfil: [number, number][], n = 56): T.BufferGeometry {
  const P: number[] = [], U: number[] = [], I: number[] = [];
  perfil.forEach(([y, k], j) => { for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * Math.PI, [x, z] = contorn(t, k); P.push(x, y, z); U.push(i / 8, y / 1.2); if (j && i < n) { const a = (j - 1) * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Butxaca que segueix la corba de la bossa. */
function butxaca(t0: number, t1: number, y0: number, y1: number, gruix: number): T.BufferGeometry {
  const n = 22, m = 14, P: number[] = [], I: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, v = (j / m) * 2 - 1, b = (1 - Math.abs(u) ** 6) ** 0.5 * (1 - Math.abs(v) ** 6) ** 0.5, [x, z] = contorn(t0 + ((t1 - t0) * (u * 0.97 + 1)) / 2, 1 + gruix * b); P.push(x, y0 + ((y1 - y0) * (v + 1)) / 2, z); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function creaBossa(c1: string, c2: string, vinil = false): Bossa3D {
  const g = new T.Group(), D: { dispose(): void }[] = [], r = <X extends { dispose(): void }>(x: X) => { D.push(x); return x; };
  const mat = (color: string, o: T.MeshPhysicalMaterialParameters = {}) => r(new T.MeshPhysicalMaterial({ color, roughness: vinil ? 0.5 : 0.72, clearcoat: vinil ? 0.4 : 0.12, side: T.DoubleSide, ...o }));
  const a = mat(c1), b = mat(c2), negre = mat('#17191a'), acer = r(new T.MeshStandardMaterial({ color: '#c9cdd1', metalness: 1, roughness: 0.25 })), pell = mat('#7a4b2a', { roughness: 0.5 });
  const posa = (q: T.BufferGeometry, m: T.Material) => { const x = new T.Mesh(r(q), m); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  posa(tub([[0, 0.001], [0, 0.9], [0.05, 0.98], [0.5, 1.02], [0.55, 1.0]]), negre);
  posa(tub([[0.5, 0.99], [3, 1], [6, 0.985], [H - 0.6, 1]]), a);
  posa(tub([[H - 0.62, 1.0], [H - 0.58, 1.06], [H - 0.05, 1.08], [H + 0.03, 1.05], [H + 0.03, 0.97], [H - 0.5, 0.95]]), b);
  posa(tub([[H - 0.45, 0.96], [H - 0.45, 0.001]]), mat('#0d0f0f', { roughness: 1 }));
  for (const [y, k] of [[2.1, 1.006], [6.3, 1.0]] as const) posa(tub([[y, k], [y + 0.02, k + 0.02], [y + 0.22, k + 0.02], [y + 0.24, k]]), b);
  posa(butxaca(0.15 * Math.PI, 0.85 * Math.PI, 0.75, 4.0, 0.42), a); posa(butxaca(0.22 * Math.PI, 0.78 * Math.PI, 4.25, 6.05, 0.26), a);
  posa(butxaca(-0.22 * Math.PI, 0.13 * Math.PI, 0.8, 5.4, 0.3), a); posa(butxaca(0.87 * Math.PI, 1.22 * Math.PI, 0.8, 5.4, 0.3), a);
  // Cremalleres i nansa
  const crem = (t0: number, t1: number, y: number, k: number) => posa(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const [x, z] = contorn(t0 + ((t1 - t0) * i) / 11, k); return new T.Vector3(x, y, z); })), 30, 0.028, 6), acer);
  crem(0.24 * Math.PI, 0.76 * Math.PI, 3.55, 1.405); crem(0.3 * Math.PI, 0.7 * Math.PI, 5.72, 1.245);
  const dy = (x: number) => new T.Vector3(x, 0, 0);
  posa(new T.TubeGeometry(new T.CatmullRomCurve3([[RX * 0.9, H - 0.2, -0.75], [RX * 1.2, H - 1.6, -1.55], [RX * 0.9, H - 4.2, -1.75], [RX * 0.55, H - 6.0, -1.15]].map((p) => new T.Vector3(...(p as [number, number, number])))), 40, 0.16, 8).scale(1, 1, 1), pell);
  void dy;
  posa(new T.TubeGeometry(new T.CatmullRomCurve3([[0.35, H - 0.1, 1.1], [0.35, H + 0.16, 1.45], [-0.35, H + 0.16, 1.45], [-0.35, H - 0.1, 1.1]].map((p) => new T.Vector3(...(p as [number, number, number])))), 24, 0.07, 8), pell);
  // Potes, plegades enrere
  for (const s of [1, -1]) { const p = posa(new T.CylinderGeometry(0.055, 0.055, 7.6, 10), acer); p.position.set(s * 1.15, 4.0, -2.0); p.rotation.set(0.33, 0, s * 0.13); const t = posa(new T.SphereGeometry(0.12, 12, 8), negre); t.position.set(s * 1.64, 0.36, -3.23); }
  return { grup: g, llenca: () => D.forEach((x) => x.dispose()) };
}
