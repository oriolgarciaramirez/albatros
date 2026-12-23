import * as T from 'three';

type M = T.MeshPhysicalMaterial;
const tex = (t: T.Texture | null | undefined) => (t ? `${t.source.uuid}:${t.repeat.x},${t.repeat.y}` : '');
/** Dos materials que només es diferencien pel color es poden dibuixar junts: el color passa als vèrtexs */
const signa = (m: M) => JSON.stringify([m.type, m.side, m.transparent, m.opacity, m.roughness, m.metalness, m.clearcoat, m.clearcoatRoughness, m.sheen, m.sheen ? m.sheenColor?.getHex() : 0, m.sheenRoughness, m.normalScale?.toArray(), tex(m.normalMap), tex(m.map), tex(m.roughnessMap), m.emissive?.getHex(), m.envMapIntensity, m.alphaTest]);

/**
 * Ajunta totes les malles quietes d'un grup en una per cada mena de material. Una bossa amb catorze pals passa de centenars de
 * dibuixos per imatge a una dotzena, sense canviar res del que es veu. Les geometries i els materials originals es poden alliberar.
 */
export function fusiona(arrel: T.Object3D): { grup: T.Group; llenca: () => void } {
  arrel.updateMatrixWorld(true); const inv = arrel.matrixWorld.clone().invert(), lots = new Map<string, { m: M; ombra: boolean; l: { g: T.BufferGeometry; w: T.Matrix4; c: T.Color; ini: number; n: number }[] }>();
  arrel.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.visible) return; const g = o.geometry as T.BufferGeometry, ms = Array.isArray(o.material) ? (o.material as M[]) : [o.material as M], tot = g.index ? g.index.count : g.attributes.position!.count;
    for (const q of ms.length > 1 ? g.groups : [{ start: 0, count: tot, materialIndex: 0 }]) { const m = ms[q.materialIndex ?? 0]!, k = `${signa(m)}|${o.castShadow}`; let l = lots.get(k); if (!l) { l = { m, ombra: o.castShadow, l: [] }; lots.set(k, l); } l.l.push({ g, w: inv.clone().multiply(o.matrixWorld), c: m.color, ini: q.start, n: Math.min(q.count, tot - q.start) }); }
  });
  const grup = new T.Group(), D: { dispose(): void }[] = [], v = new T.Vector3(), N = new T.Matrix3();
  for (const { m, ombra, l } of lots.values()) {
    const P: number[] = [], R: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
    for (const { g, w, c, ini, n } of l) {
      const p = g.attributes.position!, r = g.attributes.normal!, u = g.attributes.uv, nou = new Map<number, number>(), gira = w.determinant() < 0; N.getNormalMatrix(w); const punt = (i: number) => { let k = nou.get(i); if (k === undefined) { k = P.length / 3; nou.set(i, k); v.fromBufferAttribute(p, i).applyMatrix4(w); P.push(v.x, v.y, v.z); v.fromBufferAttribute(r, i).applyMatrix3(N).normalize(); R.push(v.x, v.y, v.z); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); C.push(c.r, c.g, c.b); } return k; };
      for (let i = ini; i < ini + n; i += 3) { const t = [0, 1, 2].map((k) => punt(g.index ? g.index.getX(i + k) : i + k)); if (gira) t.reverse(); I.push(...t); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(R, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const mat = m.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; const x = new T.Mesh(g, mat); x.castShadow = ombra; x.receiveShadow = true; grup.add(x); D.push(g, mat);
  }
  grup.position.copy(arrel.position); grup.quaternion.copy(arrel.quaternion); grup.scale.copy(arrel.scale); return { grup, llenca: () => D.forEach((x) => x.dispose()) };
}
