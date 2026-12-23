import * as T from 'three';
import type { Avatar, Pal } from '../tipus';
import { ordenaBossa } from '../lib/ordreBossa';
import { creaBossa, llocVentall } from './bossa3d';
import { creaCos, type Cos } from './cos';
import { formaCos } from './tipus';
import { creaEscena } from './escena';
import { fusiona } from './fusiona';
import { creaPal } from './pals3d';
import { Esquelet, type Postura } from './postura';
import { creaSwing, marcaPal, R_BOLA, RUTINA, type Swing } from './swing';

export type Gest = 'repos' | 'swing';
export type Pla = 'cos' | 'bust' | 'sol';
export type Opcions = { avatar: Avatar; pals: Pal[]; bossa: { c1: string; c2: string }; esquerra: boolean; ambBossa?: boolean };
/** El golfista sense càmera ni llums: es pot posar en qualsevol escena */
export type Actor = { grup: T.Group; bossa: T.Object3D | null; /** On és la bola abans de picar-la */ bola: () => T.Vector3; /** Segon del swing en què la cara toca la bola */ impacte: () => number; gest: (g: Gest) => number; dura: () => number; aplica: (t: number) => void; mesures: () => { alt: number; centre: [number, number, number]; mig: number }; vesteix: (o: Opcions, prepara?: (g: T.Object3D) => Promise<unknown>) => Promise<void>; llenca: () => void };
export type FiguraViva = {
  camera: T.PerspectiveCamera; centre: T.Vector3; enquadra: (p: Pla, aspecte: number) => void; /** Des d'on es mira cada pla, per a la càmera que segueix el dit */ vista: (p: Pla, aspecte: number) => { centre: T.Vector3; az: number; el: number; dist: number }; /** Segons que dura el gest d'ara */ dura: () => number; mida: (w: number, h: number, dpr?: number) => void;
  /** Comença un gest. Retorna quant dura, en segons */
  gest: (g: Gest) => number;  /** Pinta l'instant t (en segons des de l'inici del gest). Retorna si encara es mou */ pinta: (t: number) => boolean;
  /** Canvia d'aspecte sense refer l'escena: els colors, a l'instant; el cabell, la complexió o la barba, només el cos */ vesteix: (o: Opcions) => Promise<void>; /** Dibuixos i triangles de l'última imatge, per a les mesures */ info: () => { dibuixos: number; triangles: number }; llenca: () => void;
};
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const REPOS = 40, /** El pal del golfista és més gruixut i més curt que un de debò, a la mida de les mans */ GROS = 1.5;
const driverDe = (pals: Pal[]) => pals.find((p) => p.actiu && p.tipus === 'driver');

/** El golfista sencer: cos, pal a la mà, bossa amb els pals de l'usuari i els dos gestos: repòs i swing. */
export async function creaActor(o: Opcions): Promise<Actor> {
  let cos!: Cos, R!: Cos['repos'], es!: Esquelet, sh!: T.Vector3, sl!: T.Vector3, ossos: T.Bone[] = [], arrel!: T.Bone, forma = '', esquerra = o.esquerra, abans: { q: Map<string, T.Quaternion>; r: T.Vector3; g: T.Vector3; v: T.Quaternion } | null = null;
  const posaCos = (c: Cos, a: Avatar) => { cos = c; R = c.repos; es = new Esquelet(c); sh = R['bra.R']!; sl = R['bra.L']!; ossos = Object.values(c.ossos); arrel = c.ossos.arrel!; forma = formaCos(a); };
  posaCos(await creaCos(o.avatar), o.avatar);
  const tot = new T.Group(), persona = new T.Group(); persona.add(cos.grup); tot.add(persona);
  let bossa: T.Object3D | null = null; const bosses: { llenca: () => void }[] = [], AVALL = V(0, -1, 0); let sw!: Swing;
  // La bola i el tee només surten quan es pica
  const bola = new T.Mesh(new T.SphereGeometry(R_BOLA, 28, 18), new T.MeshStandardMaterial({ color: '#fbfbf8', roughness: 0.35 })), tee = new T.Mesh(new T.CylinderGeometry(0.15, 0.05, 0.5, 14), new T.MeshStandardMaterial({ color: '#e9d9b0', roughness: 0.7 })); bola.castShadow = true; bola.visible = tee.visible = false; persona.add(bola, tee);
  let recolzat: { vara: T.Vector3; cara: T.Vector3; grip: T.Vector3 } | null = null;
  /** El swing es resol per a aquest cos i aquest pal: la cara del pal passa per la bola */
  const midaPal = () => { recolzat = null; sw = creaSwing(cos, pal.llarg, GROS); pal.grup.scale.setScalar(sw.escala); bola.position.copy(sw.bola); tee.position.set(sw.bola.x, sw.bola.y - R_BOLA - 0.23, sw.bola.z); };
  const seu = driverDe(o.pals), sencer = creaPal('driver', seu?.loft ?? 10, seu?.colors ?? {}, 7.6), pal = { ...fusiona(sencer.grup), llarg: sencer.llarg }; sencer.llenca(); persona.add(pal.grup); midaPal();
  if (o.ambBossa !== false) {
    const b = creaBossa(o.bossa.c1, o.bossa.c2, true); b.grup.position.set(8.4, 0, -1.6); b.grup.rotation.set(-0.12, -0.3, 0); b.grup.scale.setScalar(1.36); bosses.push(b);
    const l = ordenaBossa(o.pals).filter((p) => p.id !== seu?.id); l.forEach((p, i) => { const x = creaPal(p.tipus, p.loft, p.colors ?? {}), q = llocVentall(i, l.length); x.grup.position.copy(q.p); x.grup.quaternion.copy(q.q); b.grup.add(x.grup); bosses.push(x); });
    const f = fusiona(b.grup); tot.add(f.grup); bosses.push(f); bossa = f.grup;
  }
  // Esquerrà: tota l'escena és el mirall de la d'un dretà, guant inclòs
  tot.scale.x = o.esquerra ? -1 : 1;

  type Quadre = { p: Postura; grip: T.Vector3; vara: T.Vector3; cara?: T.Vector3 };
  /** El pal dret al costat, amb el cap a terra i la mà de darrere a dalt del grip */
  const recolza = () => {
    const vara = V(-0.2, -1, 0.1).normalize(), cara = V(0.94, -0.05, 0.34), M = marcaPal(vara, cara.addScaledVector(vara, -cara.dot(vara)).normalize()), q = new T.Quaternion().setFromRotationMatrix(M), v = V(); let baix = 0;
    pal.grup.traverse((o) => { if (!(o instanceof T.Mesh)) return; const p = (o.geometry as T.BufferGeometry).attributes.position!; for (let i = 0; i < p.count; i += 2) baix = Math.min(baix, v.fromBufferAttribute(p, i).multiplyScalar(sw.escala).applyQuaternion(q).y); });
    const alt = 0.02 - baix; return { vara, cara: cara.clone(), grip: V(sh.x - 1.9, alt, 1.5) };
  };
  // En repòs: respira, canvia el pes de cama i mira el camp, amb ritmes que no coincideixen mai. El pal no es mou de lloc.
  const repos = (t: number): Quadre => {
    const r = Math.sin(t * 1.35) * 0.5 + 0.5, m = Math.sin(t * 0.52) * 0.7 + Math.sin(t * 0.83 + 1.1) * 0.3, mi = Math.tanh(Math.sin(t * 0.41 + 0.4) * 2.2) - Math.tanh(Math.sin(0.4) * 2.2), c = (recolzat ??= recolza());
    return { p: { maluc: V(-0.16 + m * 0.1, -0.1 - Math.abs(m) * 0.02, 0), malucGir: new T.Euler(0, 0.05 + m * 0.02, 0.018 + m * 0.022), tronc: new T.Euler(-0.012 - 0.018 * r, -0.05 + mi * 0.03, -0.03 - m * 0.018), mira: new T.Euler(-0.02 - 0.012 * r + 0.02 * mi, 0.15 + mi * 0.2, 0.012 * m - 0.015 * mi), peus: [{ x: R['peu.L']!.x * 0.95, z: 0.25, gir: 0.26, talo: 0 }, { x: R['peu.R']!.x * 0.95, z: -0.05, gir: 0.2, talo: 0 }],
      mans: [{ punt: V(sl.x + 1.75, sl.y - 5.7 + r * 0.05, 0.75), eix: V(-0.2, 0.1, 1).normalize(), dits: V(0.25, -1, 0.12) }, { punt: c.grip.clone().addScaledVector(c.vara, 1.15), eix: c.vara.clone().negate(), dits: V(0.45, 0, 0.9), colze: V(-0.9, -0.55, -0.75) }] }, grip: c.grip, vara: c.vara, cara: c.cara };
  };
  const swing = (t: number): Quadre => { const x = sw.posa(t - RUTINA); return { p: x.postura, grip: x.grip, vara: x.vara, cara: x.cara }; };
  const QUADRES: Record<Gest, (t: number) => Quadre> = { repos, swing };
  let actual: Gest = 'repos', vestits = 0;
  const foto = () => ({ q: new Map(ossos.map((b) => [b.name, b.quaternion.clone()])), r: arrel.position.clone(), g: pal.grup.position.clone(), v: pal.grup.quaternion.clone() });
  const aplica = (t: number) => {
    const x = QUADRES[actual](t); es.aplica(x.p); if (x.p.maluc.y > 0) arrel.position.y = R.arrel!.y + x.p.maluc.y; cos.penja();
    pal.grup.position.copy(x.grip); if (x.cara) pal.grup.quaternion.setFromRotationMatrix(marcaPal(x.vara, x.cara)); else pal.grup.quaternion.setFromUnitVectors(AVALL, x.vara);
    const enSwing = actual === 'swing', vol = enSwing ? t - RUTINA - sw.impacte : -1; bola.visible = enSwing && t > 0.25 && vol < 1.6; tee.visible = bola.visible;
    // La bola surt en el mateix instant que la cara hi arriba
    bola.position.copy(sw.bola); if (vol > 0) { bola.position.x += Math.cos(0.19) * 260 * vol; bola.position.y += Math.sin(0.19) * 260 * vol; }
    // Els ulls busquen la bola i, un cop ha sortit, la segueixen fins on arriben
    if (enSwing) { const c = es.mon('cap'), d = bola.position.clone().sub(c.p.add(V(0, 4.6, 3).applyQuaternion(c.q))).applyQuaternion(c.q.invert()).normalize(); cos.mirada(T.MathUtils.clamp(Math.atan2(d.x, d.z), -0.55, 0.55), T.MathUtils.clamp(Math.asin(d.y), -0.5, 0.3)); } else cos.mirada(actual === 'repos' ? 0.12 * Math.tanh(Math.sin(t * 0.41 + 0.9) * 2.2) : 0, 0);
    // Parpelleja a estones i somriu una mica quan ha acabat
    const c = (t * 0.27) % 1, d = ((t + 1.9) * 0.173) % 1, ull = Math.max(...[c, d].map((q, i) => { const w = q / (i ? 0.173 : 0.27); return w > 0.6 && w < 0.78 ? Math.sin(((w - 0.6) / 0.18) * Math.PI) : 0; })); cos.mans(actual === 'repos' ? 1 : 0); cos.cara(ull, actual === 'swing' ? 0.12 + Math.max(0, Math.min(1, (t - RUTINA - sw.dura - 0.1) / 0.6)) * 0.5 : 0.42);
    // Entre un gest i l'altre es fon en mig segon: mai un salt
    const f = Math.min(1, t / 0.5), w = f * f * (3 - 2 * f); if (abans && w < 1) { for (const b of ossos) b.quaternion.copy(abans.q.get(b.name)!.clone().slerp(b.quaternion, w)); arrel.position.lerpVectors(abans.r, arrel.position.clone(), w); pal.grup.position.lerpVectors(abans.g, pal.grup.position.clone(), w); pal.grup.quaternion.copy(abans.v.clone().slerp(pal.grup.quaternion, w)); } else if (w >= 1) abans = null;
  };
  const dur = () => (actual === 'swing' ? RUTINA + sw.dura + 1.4 : REPOS);
  aplica(1);
  return {
    grup: tot, bossa, bola: () => { const b = sw.bola.clone(); b.x *= tot.scale.x; return b; }, impacte: () => RUTINA + sw.impacte, dura: () => dur(), aplica, mesures: () => cos.f.meta.cap,
    gest(g) { abans = foto(); actual = g; return dur(); },
    async vesteix(n, prepara) {
      if (n.esquerra !== esquerra) { esquerra = n.esquerra; tot.scale.x = esquerra ? -1 : 1; }
      if (formaCos(n.avatar) === forma) { vestits++; cos.pinta(n.avatar); return; }
      const torn = ++vestits, nou = await creaCos(n.avatar);
      // Si mentrestant s'ha triat una altra cosa, aquest vestit ja no compta
      if (torn !== vestits) { nou.llenca(); return; }
      await prepara?.(nou.grup).catch(() => {}); if (torn !== vestits) { nou.llenca(); return; }
      const vell = cos; persona.remove(vell.grup); posaCos(nou, n.avatar); persona.add(nou.grup); midaPal(); abans = null; vell.llenca();
    },
    llenca() { vestits++; bosses.forEach((b) => b.llenca()); pal.llenca(); for (const m of [bola, tee]) { m.geometry.dispose(); m.material.dispose(); } cos.llenca(); },
  };
}

/** El golfista al seu estudi, per a la pantalla on es personalitza i els retrats */
export async function creaFigura(canvas: HTMLCanvasElement, o: Opcions): Promise<FiguraViva> {
  // El cos primer: si alguna cosa falla, no s'obre cap context gràfic
  const ac = await creaActor(o), e = creaEscena(canvas, true), centre = V(0, 7, 0); let esquerra = o.esquerra; e.s.add(ac.grup);
  const vista = (p: Pla, aspecte: number) => {
    const { alt, centre: cc, mig } = ac.mesures(), s = esquerra ? -1 : 1, tan = Math.tan((e.c.fov * Math.PI) / 360);
    if (p === 'bust') return { centre: V(0, cc[1] - 0.12 * mig, 0.6), az: s * 0.3, el: 0.035, dist: (1.62 * mig) / tan / Math.min(1, aspecte * 1.05) + 3 };
    const ample = p === 'cos' ? 21 : 14, h = alt + 1.8; return { centre: V(p === 'cos' ? s * 2.9 : 0, h / 2 - 0.5, 0), az: s * 0.2, el: 0.06, dist: Math.max(h / 2 / tan, ample / 2 / tan / aspecte) + 2 };
  };
  // De prop, la bossa quedaria tallada en un costat: s'aparta a poc a poc mentre la càmera s'acosta
  const x0 = ac.bossa?.position.x ?? 0, aparta = () => { if (!ac.bossa) return; const d0 = vista('bust', e.c.aspect).dist, u = Math.max(0, Math.min(1, (d0 * 1.6 - e.c.position.distanceTo(centre)) / (d0 * 0.5))); ac.bossa.position.x = x0 + 9 * u * u * (3 - 2 * u); ac.bossa.visible = u < 1; };
  // Els programes de la targeta gràfica es preparen sense aturar la pantalla
  await e.r.compileAsync(e.s, e.c).catch(() => {});
  return {
    camera: e.c, centre, vista, dura: ac.dura, gest: ac.gest,
    enquadra(p, aspecte) { const v = vista(p, aspecte), r = v.dist * Math.cos(v.el); e.c.aspect = aspecte; centre.copy(v.centre); e.c.position.set(centre.x + Math.sin(v.az) * r, centre.y + v.dist * Math.sin(v.el), centre.z + Math.cos(v.az) * r); e.c.lookAt(centre); e.c.updateProjectionMatrix(); },
    mida(w, h, dpr = 1) { e.r.setPixelRatio(dpr); e.r.setSize(w, h, false); e.c.aspect = w / h; e.c.updateProjectionMatrix(); },
    pinta(t) { ac.aplica(t); aparta(); e.r.render(e.s, e.c); return t < ac.dura(); },
    async vesteix(n) { esquerra = n.esquerra; await ac.vesteix(n, (g) => e.r.compileAsync(g, e.c, e.s)); },
    info: () => ({ dibuixos: e.r.info.render.calls, triangles: e.r.info.render.triangles }), llenca() { ac.llenca(); e.llenca(); },
  };
}

/** Una imatge transparent del golfista, per a les pantalles que no necessiten el 3D. */
export async function retrata(o: Opcions, p: Pla, g: Gest, w: number, h: number): Promise<Blob> {
  const c = document.createElement('canvas'), f = await creaFigura(c, { ...o, ambBossa: p === 'cos' });
  try { f.mida(w, h); f.enquadra(p, w / h); f.gest(g); f.pinta(1); return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('retrat'))), 'image/png')); } finally { f.llenca(); (c.getContext('webgl2') ?? null)?.getExtension('WEBGL_lose_context')?.loseContext(); }
}
