import * as T from 'three';
import type { Cos } from './cos';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const base = (a: T.Vector3, b: T.Vector3) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new T.Matrix4().makeBasis(x, y, z); };
/** Gir que porta la parella de direccions (a, b) a (c, d). */
export const alinea = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3) => new T.Quaternion().setFromRotationMatrix(base(c, d).multiply(base(a, b).transpose()));

export type Ma = { punt: T.Vector3; /** del menovell a l'índex */ eix: T.Vector3; /** del canell als dits */ dits: T.Vector3; colze?: T.Vector3 };
export type Postura = {
  maluc: T.Vector3; malucGir: T.Euler; tronc: T.Euler; mira: T.Euler;
  peus: { x: number; z: number; gir: number; talo: number }[]; mans: Ma[]; espatlles?: number;
};

export class Esquelet {
  private q: Record<string, T.Quaternion> = {};
  constructor(private c: Cos) {}
  private r(n: string) { return this.c.repos[n]!; }
  /** Posa l'os amb una orientació absoluta */
  private posa(n: string, mon: T.Quaternion) { const o = this.c.ossos[n]!, p = o.parent as T.Bone, pq = this.q[p.name] ?? new T.Quaternion(); this.q[n] = mon.clone(); o.quaternion.copy(pq.clone().invert().multiply(mon)); }
  private on(n: string): T.Vector3 { const o = this.c.ossos[n]!, p = o.parent as T.Bone; return p.name && this.c.ossos[p.name] ? this.on(p.name).add(o.position.clone().applyQuaternion(this.q[p.name]!)) : o.position.clone(); }
  private dosOssos(a: string, b: string, fi: string, obj: T.Vector3, cap: T.Vector3, eixRepos: T.Vector3) {
    const A = this.on(a), l1 = this.r(a).distanceTo(this.r(b)), l2 = this.r(b).distanceTo(this.r(fi)), d = obj.clone().sub(A), L = Math.min(d.length(), (l1 + l2) * 0.9995), n = d.clone().normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)), p = cap.clone().addScaledVector(n, -cap.dot(n)).normalize();
    const B = A.clone().addScaledVector(n, l1 * c).addScaledVector(p, l1 * s), d1 = B.clone().sub(A).normalize(), d2 = A.clone().addScaledVector(n, L).sub(B).normalize();
    const eix = p.clone().cross(n).normalize(), r1 = this.r(b).clone().sub(this.r(a)).normalize(), r2 = this.r(fi).clone().sub(this.r(b)).normalize();
    this.posa(a, alinea(r1, eixRepos, d1, eix)); this.posa(b, alinea(r2, eixRepos, d2, eix));
  }
  /** On és un os i cap on mira, amb l'última postura aplicada */
  mon(n: string) { return { p: this.on(n), q: this.q[n]!.clone() }; }
  aplica(p: Postura) {
    const E = (e: T.Euler) => new T.Quaternion().setFromEuler(e), root = this.c.ossos.arrel!;
    root.position.copy(this.r('arrel')).add(p.maluc);
    this.q = {}; const h = E(p.malucGir); this.q.arrel = h; root.quaternion.copy(h);
    const t = E(p.tronc);
    ['col1', 'col2', 'col3'].forEach((n, i) => this.posa(n, h.clone().slerp(t, (i + 1) / 3)));
    const m = E(p.mira); this.posa('coll', t.clone().slerp(m, 0.45)); this.posa('cap', m);
    const S = ['L', 'R'];
    S.forEach((s, i) => {
      const pe = p.peus[i]!, k = i ? -1 : 1, alt = this.r(`peu.${s}`).y;
      const gir = new T.Quaternion().setFromEuler(new T.Euler(0, pe.gir * k, 0)), pq = gir.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1), pe.talo));
      // En aixecar el taló, el peu gira sobre la punta
      const punta = this.r(`puntera.${s}`).clone().sub(this.r(`peu.${s}`)).setY(-alt), turm = V(pe.x, alt, pe.z).add(punta.clone().applyQuaternion(gir)).sub(punta.clone().applyQuaternion(pq));
      this.dosOssos(`cuixa.${s}`, `cama.${s}`, `peu.${s}`, turm, V(0.3 * k * Math.cos(pe.gir), 0, 1).applyQuaternion(gir), V(1));
      this.posa(`peu.${s}`, pq); this.posa(`puntera.${s}`, gir);
      // Braços
      const ma = p.mans[i]!, g = this.c.f.meta.grip[i]!, can = this.r(`ma.${s}`), gc = V(...g.c).sub(can), ge = V(...g.eix), gd = gc.clone().addScaledVector(ge, -gc.dot(ge)).normalize();
      const mq = alinea(ge, gd, ma.eix, ma.dits), W = ma.punt.clone().sub(gc.clone().applyQuaternion(mq));
      const cl = this.on(`clav.${s}`), rep = this.r(`bra.${s}`).clone().sub(this.r(`clav.${s}`)).normalize(), ves = W.clone().sub(cl).normalize(), cq = this.q.col3!.clone();
      const ara = rep.clone().applyQuaternion(cq), qc = new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(ara, ves), 0.17); this.posa(`clav.${s}`, qc.multiply(cq));
      // Si el braç no hi arriba, l'espatlla s'hi acosta una mica: la mà no ha de deixar mai el pal
      const os = this.c.ossos[`clav.${s}`]!, par = this.c.ossos.col3!; os.position.copy(this.r(`clav.${s}`)).sub(this.r('col3')); const bra = this.on(`bra.${s}`), falta = W.distanceTo(bra) - (this.r(`bra.${s}`).distanceTo(this.r(`avant.${s}`)) + this.r(`avant.${s}`).distanceTo(can)) * 0.998; if (falta > 0 && par) os.position.add(W.clone().sub(bra).setLength(Math.min(falta * 1.02, 0.75)).applyQuaternion(this.q.col3!.clone().invert()));
      const r1 = this.r(`avant.${s}`).clone().sub(this.r(`bra.${s}`)), r2 = can.clone().sub(this.r(`avant.${s}`));
      this.dosOssos(`bra.${s}`, `avant.${s}`, `ma.${s}`, W, ma.colze ?? V(k * 0.6, -0.8, -0.6), r1.clone().cross(r2).normalize());
      // El canell reparteix la torsió
      const aq = this.q[`avant.${s}`]!, eixA = r2.clone().normalize().applyQuaternion(aq), rel = mq.clone().multiply(aq.clone().invert()), pr = V(rel.x, rel.y, rel.z).dot(eixA), tw = new T.Quaternion(eixA.x * pr, eixA.y * pr, eixA.z * pr, rel.w).normalize();
      this.posa(`canell.${s}`, new T.Quaternion().slerp(tw, 0.5).multiply(aq)); this.posa(`ma.${s}`, mq);
    });
  }
}
