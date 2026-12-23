import * as T from 'three';
import { teixit } from './materials';

/** Els pals surten en ventall: el grip creua cap al costat contrari i el cap queda obert, perquè es vegin i es puguin tocar tots. Els llargs, al darrere. */
export function llocVentall(i: number, total: number): { p: T.Vector3; q: T.Quaternion } {
  const files = [Math.min(4, total), Math.min(4, Math.max(0, total - 4)), Math.min(3, Math.max(0, total - 8)), Math.max(0, total - 11)]; let f = 0, k = i; while (f < 3 && k >= files[f]!) k -= files[f++]!;
  const n = files[f]!, sx = n > 1 ? (k / (n - 1)) * 2 - 1 : 0, sz = f / 1.5 - 1, a = new T.Vector3(-0.55 * sx, 1.35, -0.3 * sz), b = new T.Vector3((f === 1 ? 0.86 : 1) * sx + (f === 1 ? 0.1 : 0), 8.4, 0.8 * sz), y = a.clone().sub(b).normalize(), x = new T.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize();
  return { p: a, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))) };
}
export type Bossa3D = { grup: T.Group; llenca: () => void };
const RX = 1.3, RZ = 1.08, H = 8.4, PI = Math.PI;
const contorn = (t: number, k = 1, e = 0.72): [number, number] => [Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e * RX * k, Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e * RZ * k];
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const suau = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function malla(P: number[], U: number[], nx: number): T.BufferGeometry {
  const I: number[] = [], ny = P.length / 3 / (nx + 1) - 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Superfície de revolució amb el contorn de la bossa. `ona` hi afegeix les arrugues del teixit. */
function tub(perfil: [number, number][], n = 72, ona?: (t: number, y: number) => number): T.BufferGeometry {
  const P: number[] = [], U: number[] = [];
  perfil.forEach(([y, k]) => { for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * PI, [x, z] = contorn(t, k + (ona?.(t, y) ?? 0)); P.push(x, y, z); U.push(i / n, y / 7.4); } });
  return malla(P, U, n);
}
type Zona = [t0: number, t1: number, y0: number, y1: number, gruix: number];
/** Volum d'una butxaca: caixa tova amb les vores marcades i una mica de panxa a baix. Retorna el punt de la superfície. */
const perBut = ([t0, t1, y0, y1, gruix]: Zona) => (u: number, v: number, dk = 0): T.Vector3 => {
  const b = Math.min(1, (1 - Math.abs(u) ** 9) ** 0.5) * Math.min(1, (1 - Math.abs(v) ** 9) ** 0.5), panxa = 1 + 0.16 * (1 - v) * (1 - u * u), y = y0 + ((y1 - y0) * (v + 1)) / 2;
  const [x, z] = contorn(t0 + ((t1 - t0) * (u * 0.985 + 1)) / 2, 1 + gruix * b * panxa + dk); return V(x, y, z);
};
function butxaca(z: Zona, n = 26, m = 20): T.BufferGeometry { const f = perBut(z), P: number[] = [], U: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const e = (k: number) => Math.sin(((k * 2 - 1) * PI) / 2), p = f(e(i / n), e(j / m), 0.006 * Math.sin(i * 1.7 + j * 0.9)); P.push(p.x, p.y, p.z); U.push(((z[1] - z[0]) * i) / n / 6.28, (z[2] + ((z[3] - z[2]) * j) / m) / 7.4); } return malla(P, U, n); }
/** Cinta plana que segueix una línia: cremalleres, ribets i corretges. */
function cinta(l: T.Vector3[], ample: number, fora: (p: T.Vector3) => T.Vector3, gruix = 0.012, rep = 1): T.BufferGeometry {
  const c = new T.CatmullRomCurve3(l), n = Math.max(24, l.length * 4), P: number[] = [], U: number[] = [], L = c.getLength();
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), o = fora(p).normalize(), b = t.clone().cross(o).normalize(); for (let k = 0; k <= 4; k++) { const s = k / 2 - 1, q = p.clone().addScaledVector(b, (s * ample) / 2).addScaledVector(o, gruix * (1 - s ** 4)); P.push(q.x, q.y, q.z); U.push((i / n) * L * rep, k / 4); } }
  return malla(P, U, 4);
}
const cordo = (l: T.Vector3[], r: number, tancat = false, n = l.length * 5) => new T.TubeGeometry(new T.CatmullRomCurve3(l, tancat), n, r, 5, tancat);
const enfora = (p: T.Vector3) => V(p.x / RX ** 2, 0, p.z / RZ ** 2);

/** Placa de goma amb les inicials de l'app, sense cap marca comercial. */
function placa(c: string): T.CanvasTexture {
  const k = document.createElement('canvas'); k.width = 256; k.height = 160; const x = k.getContext('2d')!; x.fillStyle = '#15181a'; x.fillRect(0, 0, 256, 160); x.strokeStyle = c; x.lineWidth = 5; x.beginPath(); x.roundRect(12, 12, 232, 136, 22); x.stroke();
  x.fillStyle = c; x.font = '800 74px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('RG', 128, 92); x.font = '600 21px system-ui, sans-serif'; x.fillText('STAND 14', 128, 126); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Bossa de peu: base de goma, cos de teixit ripstop per panells, butxaques amb cremallera, coll encoixinat, corretja doble i potes. */
export function creaBossa(c1: string, c2: string, vinil = false): Bossa3D {
  void vinil; const g = new T.Group(), D: { dispose(): void }[] = [], r = <X extends { dispose(): void }>(x: X) => { D.push(x); return x; }, to = (c: string, k: number) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
  const tela = (color: string, u = 9, v = 9, o: T.MeshPhysicalMaterialParameters = {}) => r(new T.MeshPhysicalMaterial({ color, roughness: 0.62, normalMap: r(teixit('ripstop', u, v)), normalScale: new T.Vector2(0.42, 0.42), sheen: 0.35, sheenRoughness: 0.55, sheenColor: new T.Color(color).lerp(new T.Color('#fff'), 0.35), side: T.DoubleSide, ...o }));
  const a = tela(c1), fosc = tela(to(c1, 0.72)), b = tela(c2, 9, 9, { roughness: 0.55 }), goma = r(new T.MeshPhysicalMaterial({ color: '#17191a', roughness: 0.55, clearcoat: 0.12, normalMap: r(teixit('pell', 5)), normalScale: new T.Vector2(0.25, 0.25), side: T.DoubleSide })), ribet = r(new T.MeshStandardMaterial({ color: c2, roughness: 0.5 })), costura = r(new T.MeshStandardMaterial({ color: to(c1, 0.55), roughness: 0.8 }));
  const zip = r(new T.MeshStandardMaterial({ color: '#23272a', roughness: 0.38, metalness: 0.35, normalMap: r(teixit('cremallera', 1.6, 1)), normalScale: new T.Vector2(1.3, 1.3), side: T.DoubleSide })), acer = r(new T.MeshStandardMaterial({ color: '#d5d9dc', metalness: 1, roughness: 0.22 })), carboni = r(new T.MeshPhysicalMaterial({ color: '#202427', metalness: 0.5, roughness: 0.32, clearcoat: 0.8 })), pell = r(new T.MeshPhysicalMaterial({ color: '#7a4b2a', roughness: 0.52, normalMap: r(teixit('pell', 2)), normalScale: new T.Vector2(0.6, 0.6), clearcoat: 0.15 })), encoixinat = r(new T.MeshPhysicalMaterial({ color: '#1d2123', roughness: 0.85, normalMap: r(teixit('malla', 5, 1.6)), normalScale: new T.Vector2(0.9, 0.9), sheen: 0.3, side: T.DoubleSide })), feltre = r(new T.MeshStandardMaterial({ color: '#2b3033', roughness: 1, normalMap: r(teixit('feltre', 3)) }));
  const posa = (q: T.BufferGeometry, m: T.Material) => { const x = new T.Mesh(r(q), m); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  // Base emmotllada amb nervis
  posa(tub([[0, 0.001], [0, 0.86], [0.05, 0.965], [0.16, 1.01], [0.5, 1.025], [0.62, 1.03], [0.68, 1.0]], 72, (t, y) => (y > 0.12 && y < 0.6 ? 0.012 * Math.max(0, Math.sin(t * 22)) ** 6 : 0)), goma);
  // Cos: panells cosits, amb les arrugues que fa el pes
  const ona = (t: number, y: number) => 0.012 * Math.sin(y * 2.1 + Math.sin(t * 3) * 1.4) * Math.sin(t * 5 + y) - 0.022 * Math.exp(-((y - 6.5) ** 2) / 0.12) - 0.014 * Math.exp(-((y - 2.2) ** 2) / 0.05);
  posa(tub(Array.from({ length: 42 }, (_, i) => [0.62 + (i / 41) * (H - 1.3), 0.995] as [number, number]), 84, ona), a);
  for (const t of [0.12, 0.88, 1.2, 1.8]) posa(cordo(Array.from({ length: 16 }, (_, i) => { const y = 0.7 + (i / 15) * (H - 1.45), [x, z] = contorn(t * PI, 1.0 + ona(t * PI, y)); return V(x, y, z); }), 0.022), costura);
  // Franja de color i ribets
  posa(tub([[6.18, 0.998], [6.2, 1.012], [6.62, 1.008], [6.64, 0.994]], 72, ona), b); for (const y of [6.17, 6.65]) posa(cordo(Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * 2 * PI, [x, z] = contorn(t, 1.012 + ona(t, y)); return V(x, y, z); }), 0.02, true, 90), costura);

  const cremallera = (l: T.Vector3[], tira = true) => {
    posa(cinta(l, 0.15, enfora, 0.012, 3.4), zip); const vores = (d: number) => l.map((p, i) => { const q = l[Math.min(l.length - 1, i + 1)]!.clone().sub(l[Math.max(0, i - 1)]!).normalize().cross(enfora(p).normalize()); return p.clone().addScaledVector(q, d).addScaledVector(enfora(p).normalize(), 0.012); }); for (const d of [-0.1, 0.1]) posa(cordo(vores(d), 0.017), costura);
    if (tira) { const p = l.at(-2)!, o = enfora(p).normalize(), c = posa(new T.BoxGeometry(0.1, 0.13, 0.05), acer); c.position.copy(p).addScaledVector(o, 0.045); c.lookAt(c.position.clone().add(o)); posa(cordo([p.clone().addScaledVector(o, 0.06), p.clone().addScaledVector(o, 0.11).add(V(0, -0.14, 0)), p.clone().addScaledVector(o, 0.09).add(V(0, -0.4, 0))], 0.022), ribet); const t = posa(new T.CapsuleGeometry(0.04, 0.13, 4, 10), goma); t.position.copy(p).addScaledVector(o, 0.09).add(V(0, -0.48, 0)); }
  };
  const but = (z: Zona, m: T.Material, camins: [number, number][][]) => {
    posa(butxaca(z), m); const f = perBut(z), vora = Array.from({ length: 56 }, (_, i) => { const t = (i / 56) * 2 * PI, k = 0.93, e = (x: number) => Math.sign(x) * Math.min(1, Math.abs(x) ** 0.32); return f(e(Math.cos(t)) * k, e(Math.sin(t)) * (k + 0.015), 0.004); }); posa(cordo(vora, 0.027, true, 130), ribet);
    for (const c of camins) { const n = 26, l = Array.from({ length: n }, (_, i) => { const s = (i / (n - 1)) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(s)), w = s - k; return f(c[k]![0] * (1 - w) + c[k + 1]![0] * w, c[k]![1] * (1 - w) + c[k + 1]![1] * w, 0.012); }); cremallera(l); }
  };
  // Boles, davant i a baix; objectes de valor, a dalt; roba i nevera, als costats
  but([0.17 * PI, 0.83 * PI, 0.78, 3.55, 0.44], a, [[[-0.8, 0.02], [-0.72, 0.5], [-0.5, 0.66], [0.5, 0.66], [0.72, 0.5], [0.8, 0.02]]]);
  but([0.24 * PI, 0.76 * PI, 3.82, 5.98, 0.24], fosc, [[[-0.76, 0.52], [0.76, 0.52]], [[-0.76, -0.12], [0.76, -0.12]]]);
  but([-0.3 * PI, 0.135 * PI, 0.82, 5.95, 0.32], a, [[[-0.62, -0.84], [-0.62, 0.72], [-0.4, 0.86], [0.55, 0.86]]]);
  but([0.865 * PI, 1.3 * PI, 0.82, 3.6, 0.36], fosc, [[[-0.6, 0.6], [0.72, 0.6]]]); but([0.865 * PI, 1.24 * PI, 3.85, 5.95, 0.22], a, [[[-0.68, 0.62], [0.72, 0.62]]]);
  // Placa a la butxaca de dalt
  { const p = posa(new T.PlaneGeometry(0.78, 0.48, 8, 1), r(new T.MeshPhysicalMaterial({ map: r(placa(c2)), roughness: 0.5, clearcoat: 0.25 }))), q = p.geometry.attributes.position!; const f = perBut([0.24 * PI, 0.76 * PI, 3.82, 5.98, 0.24]); for (let i = 0; i < q.count; i++) { const w = f(-q.getX(i) * 0.95, -0.56 + q.getY(i) * 0.92, 0.03); q.setXYZ(i, w.x, w.y, w.z); } p.geometry.computeVertexNormals(); }
  // Coll: vora encoixinada, separadors folrats i nansa integrada
  posa(tub([[H - 0.74, 0.99], [H - 0.7, 1.05], [H - 0.5, 1.085], [H - 0.18, 1.09], [H + 0.02, 1.07], [H + 0.1, 1.02], [H + 0.08, 0.965], [H - 0.1, 0.94], [H - 0.6, 0.93]]), goma); posa(tub([[H - 0.44, 1.092], [H - 0.42, 1.102], [H - 0.28, 1.102], [H - 0.26, 1.094]]), b);
  posa(tub([[H - 0.62, 0.935], [H - 0.62, 0.001]]), r(new T.MeshStandardMaterial({ color: '#090b0b', roughness: 1 })));
  const div = (x0: number, z0: number, x1: number, z1: number) => { const d = V(x1 - x0, 0, z1 - z0), m = posa(new T.CapsuleGeometry(0.055, d.length() - 0.06, 6, 12), feltre); m.position.set((x0 + x1) / 2, H - 0.03, (z0 + z1) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); const p = posa(new T.PlaneGeometry(Math.hypot(x1 - x0, z1 - z0), 0.55), feltre); p.position.set((x0 + x1) / 2, H - 0.3, (z0 + z1) / 2); p.rotation.y = -Math.atan2(z1 - z0, x1 - x0); };
  for (const z of [-0.36, 0.3]) div(-1.12, z, 1.12, z); for (const [x, z0, z1] of [[0, -0.95, -0.36], [-0.36, -0.36, 0.3], [0.36, -0.36, 0.3], [0, 0.3, 0.95]] as const) div(x, z0, x, z1);
  posa(cordo([V(0.56, H - 0.3, 1.1), V(0.56, H - 0.06, 1.5), V(0.24, H + 0.02, 1.66), V(-0.24, H + 0.02, 1.66), V(-0.56, H - 0.06, 1.5), V(-0.56, H - 0.3, 1.1)], 0.075, false, 40), pell); posa(cordo([V(0.24, H + 0.02, 1.66), V(-0.24, H + 0.02, 1.66)], 0.1, false, 12), encoixinat);
  // Corretja doble encoixinada, amb sivelles
  const tira = (l: [number, number, number][], ample: number, m: T.Material, gruix: number) => posa(cinta(l.map((p) => V(...p)), ample, (p) => V(p.x * 0.3 + 0.0001, 0.12, p.z + 0.6), gruix, 1), m);
  for (const s of [1, -1]) {
    tira([[s * 0.5, H - 0.55, -1.12], [s * 0.95, H - 1.0, -1.72], [s * 1.28, H - 2.2, -2.12], [s * 1.18, H - 3.6, -2.08], [s * 0.82, H - 4.6, -1.7]], 0.46, encoixinat, 0.13); tira([[s * 0.5, H - 0.5, -1.13], [s * 0.96, H - 0.99, -1.8], [s * 1.3, H - 2.2, -2.27], [s * 1.2, H - 3.6, -2.23], [s * 0.82, H - 4.62, -1.78]], 0.17, b, 0.03);
    tira([[s * 0.82, H - 4.55, -1.72], [s * 0.62, H - 5.4, -1.36], [s * 0.42, H - 6.1, -1.13]], 0.15, goma, 0.03); const v = posa(new T.TorusGeometry(0.12, 0.028, 8, 20), acer); v.position.set(s * 0.8, H - 4.66, -1.74); v.rotation.set(0.3, s * 0.4, 0); v.scale.set(1.2, 0.8, 1);
  }
  // Potes amb peus de goma i el mecanisme de dalt
  const bloc = posa(new T.BoxGeometry(1.35, 0.42, 0.3), goma); bloc.position.set(0, H - 0.98, -1.17);
  for (const s of [1, -1]) { const p0 = V(s * 0.52, H - 1.02, -1.28), p1 = V(s * 1.62, 0.34, -3.15), d = p1.clone().sub(p0), p = posa(new T.CylinderGeometry(0.058, 0.05, d.length(), 14), carboni); p.position.copy(p0).addScaledVector(d, 0.5); p.quaternion.setFromUnitVectors(V(0, -1, 0), d.clone().normalize()); const an = posa(new T.CylinderGeometry(0.075, 0.075, 0.24, 14), acer); an.position.copy(p0).addScaledVector(d, 0.06); an.quaternion.copy(p.quaternion); const t = posa(new T.SphereGeometry(0.16, 18, 12), goma); t.scale.set(1.15, 0.62, 1.4); t.position.copy(p1).add(V(0, -0.1, 0)); }
  // Anella i tovallola plegada
  { const an = posa(new T.TorusGeometry(0.13, 0.024, 8, 24), acer); an.position.set(1.5, H - 0.72, 0.52); an.rotation.y = 0.5; const n = 12, m = 22, P: number[] = [], U: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n - 0.5, v = j / m, w = 0.16 + 0.42 * suau(0, 0.4, v); P.push(1.53 + 0.05 * Math.sin(i * 1.6 + v * 3) * suau(0, 0.3, v) + 0.34 * suau(0.05, 0.75, v), H - 0.84 - v * 2.0, 0.52 + u * w * 1.5); U.push(i / n, v * 2.4); } posa(malla(P, U, n), r(new T.MeshPhysicalMaterial({ color: '#f1f0ea', roughness: 0.95, normalMap: r(teixit('feltre', 2)), normalScale: new T.Vector2(1.2, 1.2), sheen: 0.6, side: T.DoubleSide }))); const fr = posa(new T.PlaneGeometry(0.9, 0.12), ribet); fr.position.set(1.93, H - 2.55, 0.52); fr.visible = false; fr.rotation.y = PI / 2; fr.scale.x = 0.94; }
  return { grup: g, llenca: () => D.forEach((x) => x.dispose()) };
}
