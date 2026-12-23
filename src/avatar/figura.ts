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
import { creaSwing, marcaPal, RUTINA, type Swing } from './swing';

export type Gest = 'repos' | 'swing' | 'celebra';
export type Pla = 'cos' | 'bust' | 'sol';
export type Opcions = { avatar: Avatar; pals: Pal[]; bossa: { c1: string; c2: string }; esquerra: boolean; ambBossa?: boolean };
export type FiguraViva = {
  camera: T.PerspectiveCamera; centre: T.Vector3; enquadra: (p: Pla, aspecte: number) => void; mida: (w: number, h: number, dpr?: number) => void;
  /** Comença un gest. Retorna quant dura, en segons */
  gest: (g: Gest) => number;  /** Pinta l'instant t (en segons des de l'inici del gest). Retorna si encara es mou */ pinta: (t: number) => boolean;
  /** Canvia d'aspecte sense refer l'escena: els colors, a l'instant; el cabell, la complexió o la barba, només el cos */ vesteix: (o: Opcions) => Promise<void>; /** Dibuixos i triangles de l'última imatge, per a les mesures */ info: () => { dibuixos: number; triangles: number }; llenca: () => void;
};
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const DUR = { repos: 40, celebra: 3.4 };
const driverDe = (pals: Pal[]) => pals.find((p) => p.actiu && p.tipus === 'driver');

/** El golfista sencer: cos, pal a la mà, bossa amb els pals de l'usuari i els tres gestos. */
export async function creaFigura(canvas: HTMLCanvasElement, o: Opcions): Promise<FiguraViva> {
  // El cos primer: si no hi ha connexió i no és a la memòria, no s'obre cap context gràfic
  let cos!: Cos, R!: Cos['repos'], es!: Esquelet, k = 1, sh!: T.Vector3, sl!: T.Vector3, ossos: T.Bone[] = [], arrel!: T.Bone, forma = '', esquerra = o.esquerra, abans: { q: Map<string, T.Quaternion>; r: T.Vector3; g: T.Vector3; v: T.Quaternion } | null = null;
  const posaCos = (c: Cos, a: Avatar) => { cos = c; R = c.repos; es = new Esquelet(c); k = R.cap!.y / 16; sh = R['bra.R']!; sl = R['bra.L']!; ossos = Object.values(c.ossos); arrel = c.ossos.arrel!; forma = formaCos(a); };
  posaCos(await creaCos(o.avatar), o.avatar);
  const e = creaEscena(canvas, true), tot = new T.Group(), persona = new T.Group(); persona.add(cos.grup); tot.add(persona); e.s.add(tot);
  const bosses: { llenca: () => void }[] = [], AVALL = V(0, -1, 0); let sw!: Swing;
  // La bola i el tee només surten quan es pica
  const bola = new T.Mesh(new T.SphereGeometry(0.2135, 24, 16), new T.MeshStandardMaterial({ color: '#fbfbf8', roughness: 0.35 })), tee = new T.Mesh(new T.CylinderGeometry(0.09, 0.03, 0.42, 12), new T.MeshStandardMaterial({ color: '#e9d9b0', roughness: 0.7 })); bola.castShadow = true; bola.visible = tee.visible = false; persona.add(bola, tee);
  let recolzat: { vara: T.Vector3; cara: T.Vector3; grip: T.Vector3 } | null = null;
  /** El swing es resol per a aquest cos i aquest pal: la cara del pal passa per la bola */
  const midaPal = () => { recolzat = null; sw = creaSwing(cos, pal.llarg); pal.grup.scale.setScalar(sw.escala); bola.position.copy(sw.bola); tee.position.set(sw.bola.x, sw.bola.y - 0.2135 - 0.2, sw.bola.z); };
  const seu = driverDe(o.pals), sencer = creaPal('driver', seu?.loft ?? 10, seu?.colors ?? {}, true), pal = { ...fusiona(sencer.grup), llarg: sencer.llarg }; sencer.llenca(); persona.add(pal.grup); midaPal();
  if (o.ambBossa !== false) {
    const b = creaBossa(o.bossa.c1, o.bossa.c2, true); b.grup.position.set(4.5, 0, -0.9); b.grup.rotation.set(-0.12, -0.3, 0); b.grup.scale.setScalar(0.9); bosses.push(b);
    const l = ordenaBossa(o.pals).filter((p) => p.id !== seu?.id); l.forEach((p, i) => { const x = creaPal(p.tipus, p.loft, p.colors ?? {}, true), q = llocVentall(i, l.length); x.grup.position.copy(q.p); x.grup.quaternion.copy(q.q); b.grup.add(x.grup); bosses.push(x); });
    const f = fusiona(b.grup); tot.add(f.grup); bosses.push(f);
  }
  // Esquerrà: tota l'escena és el mirall de la d'un dretà, guant inclòs
  tot.scale.x = o.esquerra ? -1 : 1;

  type Quadre = { p: Postura; grip: T.Vector3; vara: T.Vector3; cara?: T.Vector3 };
  /** El pal dret al costat, amb el cap a terra i la mà de darrere a dalt del grip */
  const recolza = () => {
    const vara = V(-0.1, -1, 0.13).normalize(), cara = V(0.94, -0.05, 0.34), M = marcaPal(vara, cara.addScaledVector(vara, -cara.dot(vara)).normalize()), q = new T.Quaternion().setFromRotationMatrix(M), v = V(); let baix = 0;
    pal.grup.traverse((o) => { if (!(o instanceof T.Mesh)) return; const p = (o.geometry as T.BufferGeometry).attributes.position!; for (let i = 0; i < p.count; i += 2) baix = Math.min(baix, v.fromBufferAttribute(p, i).multiplyScalar(sw.escala).applyQuaternion(q).y); });
    const alt = 0.02 - baix; return { vara, cara: cara.clone(), grip: V(sh.x * 1.02 - vara.x * -alt * 0.35, alt, 1.15 * k) };
  };
  // En repòs: respira, canvia el pes de cama i mira el camp, amb ritmes que no coincideixen mai. El pal no es mou de lloc.
  const repos = (t: number): Quadre => {
    const r = Math.sin(t * 1.35) * 0.5 + 0.5, m = Math.sin(t * 0.52) * 0.7 + Math.sin(t * 0.83 + 1.1) * 0.3, mi = Math.tanh(Math.sin(t * 0.41 + 0.4) * 2.2) - Math.tanh(Math.sin(0.4) * 2.2), c = (recolzat ??= recolza());
    return { p: { maluc: V(-0.16 + m * 0.1, -0.1 - Math.abs(m) * 0.02, 0), malucGir: new T.Euler(0, 0.05 + m * 0.02, 0.018 + m * 0.022), tronc: new T.Euler(-0.012 - 0.018 * r, -0.05 + mi * 0.03, -0.03 - m * 0.018), mira: new T.Euler(-0.02 - 0.012 * r + 0.02 * mi, 0.15 + mi * 0.2, 0.012 * m - 0.015 * mi), peus: [{ x: R['peu.L']!.x * 0.62, z: 0.2, gir: 0.26, talo: 0 }, { x: R['peu.R']!.x * 0.62, z: -0.05, gir: 0.2, talo: 0 }],
      mans: [{ punt: V(sl.x + 0.95, sl.y - 5.75 * k + r * 0.04, 0.55), eix: V(-0.25, -0.2, 1).normalize(), dits: V(0.06, -1, 0.05) }, { punt: c.grip.clone().addScaledVector(c.vara, 0.62), eix: c.vara.clone().negate(), dits: V(0.45, 0, 0.9), colze: V(-0.9, -0.55, -0.75) }] }, grip: c.grip, vara: c.vara, cara: c.cara };
  };
  const swing = (t: number): Quadre => { const x = sw.posa(t - RUTINA); return { p: x.postura, grip: x.grip, vara: x.vara, cara: x.cara }; };
  /** Puny tancat amb dues estrebades curtes, i l'altra mà continua recolzada al pal */
  const celebra = (t: number): Quadre => {
    const u = Math.min(1, t / 0.42), s = u * u * (3 - 2 * u), cop = Math.exp(-((t - 0.62) ** 2) / 0.011) + 0.8 * Math.exp(-((t - 1.02) ** 2) / 0.011), q = repos(0), l = (a: number, b: number) => a + (b - a) * s;
    const puny = V(l(sl.x + 0.95, sl.x + 1.75), l(sl.y - 5.75 * k, sl.y + 1.75 * k - cop * 1.5), l(0.55, 1.75 * k + cop * 0.35));
    return { ...q, p: { ...q.p, maluc: V(-0.16 + 0.06 * s, -0.1 - cop * 0.14, 0), malucGir: new T.Euler(0, 0.05 + 0.04 * s, 0.018 - 0.02 * s), tronc: new T.Euler(-0.05 * s + cop * 0.05, 0.05 * s, -0.03 - 0.03 * s), mira: new T.Euler(-0.07 * s, 0.12 * s, 0.05 * s), mans: [{ punt: puny, eix: V(l(-0.25, -0.62), l(-0.2, 0.1), l(1, -0.78)).normalize(), dits: V(l(0.06, -0.12), l(-1, 1), l(0.05, 0.12)).normalize(), colze: V(1, -0.75, -0.35) }, q.p.mans[1]!] } };
  };
  const QUADRES: Record<Gest, (t: number) => Quadre> = { repos, swing, celebra };
  let actual: Gest = 'repos', vestits = 0;
  const foto = () => ({ q: new Map(ossos.map((b) => [b.name, b.quaternion.clone()])), r: arrel.position.clone(), g: pal.grup.position.clone(), v: pal.grup.quaternion.clone() });
  const aplica = (t: number) => {
    const x = QUADRES[actual](t); es.aplica(x.p); if (x.p.maluc.y > 0) arrel.position.y = R.arrel!.y + x.p.maluc.y;
    pal.grup.position.copy(x.grip); if (x.cara) pal.grup.quaternion.setFromRotationMatrix(marcaPal(x.vara, x.cara)); else pal.grup.quaternion.setFromUnitVectors(AVALL, x.vara);
    const enSwing = actual === 'swing', vol = enSwing ? t - RUTINA - sw.impacte : -1; bola.visible = enSwing && t > 0.25 && vol < 1.6; tee.visible = bola.visible;
    // La bola surt en el mateix instant que la cara hi arriba
    bola.position.copy(sw.bola); if (vol > 0) { bola.position.x += Math.cos(0.19) * 260 * vol; bola.position.y += Math.sin(0.19) * 260 * vol; }
    // Els ulls busquen la bola i, un cop ha sortit, la segueixen fins on arriben
    if (enSwing) { const c = es.mon('cap'), d = bola.position.clone().sub(c.p.add(V(0, 1.1 * k, 0.6 * k).applyQuaternion(c.q))).applyQuaternion(c.q.invert()).normalize(); cos.mirada(T.MathUtils.clamp(Math.atan2(d.x, d.z), -0.55, 0.55), T.MathUtils.clamp(Math.asin(d.y), -0.5, 0.3)); } else cos.mirada(actual === 'repos' ? 0.12 * Math.tanh(Math.sin(t * 0.41 + 0.9) * 2.2) : 0, 0);
    // Parpelleja a estones i somriu quan ho celebra
    const c = (t * 0.27) % 1, d = ((t + 1.9) * 0.173) % 1, ull = Math.max(...[c, d].map((q, i) => { const w = q / (i ? 0.173 : 0.27); return w > 0.6 && w < 0.78 ? Math.sin(((w - 0.6) / 0.18) * Math.PI) : 0; })); { const w = Math.min(1, t / 0.42), f = w * w * (3 - 2 * w); cos.mans(actual === 'celebra' ? f : 0, actual === 'repos' ? 1 : actual === 'celebra' ? 1 - f : 0); } cos.cara(ull, actual === 'celebra' ? Math.min(1, t / 0.35) : actual === 'swing' ? 0.12 + Math.max(0, Math.min(1, (t - RUTINA - sw.dura - 0.1) / 0.6)) * 0.5 : 0.42);
    // Entre un gest i l'altre es fon en mig segon: mai un salt
    const f = Math.min(1, t / 0.5), w = f * f * (3 - 2 * f); if (abans && w < 1) { for (const b of ossos) b.quaternion.copy(abans.q.get(b.name)!.clone().slerp(b.quaternion, w)); arrel.position.lerpVectors(abans.r, arrel.position.clone(), w); pal.grup.position.lerpVectors(abans.g, pal.grup.position.clone(), w); pal.grup.quaternion.copy(abans.v.clone().slerp(pal.grup.quaternion, w)); } else if (w >= 1) abans = null;
  };
  const centre = V(0, 7, 0), dur = () => (actual === 'swing' ? RUTINA + sw.dura + 1.4 : DUR[actual]);
  aplica(1);
  // Els programes de la targeta gràfica es preparen sense aturar la pantalla
  await e.r.compileAsync(e.s, e.c).catch(() => {});
  return {
    camera: e.c, centre,
    enquadra(p, aspecte) {
      const c = e.c, alt = cos.f.meta.cap.alt, s = esquerra ? -1 : 1; c.aspect = aspecte; const tan = Math.tan((c.fov * Math.PI) / 360);
      if (p === 'bust') { const u = cos.f.meta.cap; centre.set(0, u.ulls[1] - 0.45 * u.u, 0.2); const d = (2.35 * u.u) / tan / Math.min(1, aspecte); c.position.set(s * d * 0.3, centre.y + d * 0.03, d * 0.95); }
      else { const ample = p === 'cos' ? 13.4 : 9.6, h = alt + 1.5; centre.set(p === 'cos' ? s * 1.3 : 0, h / 2 - 0.35, 0); const d = Math.max(h / 2 / tan, ample / 2 / tan / aspecte) + 2; c.position.set(centre.x + s * d * 0.2, centre.y + d * 0.06, d * 0.98); }
      c.lookAt(centre); c.updateProjectionMatrix();
    },
    mida(w, h, dpr = 1) { e.r.setPixelRatio(dpr); e.r.setSize(w, h, false); e.c.aspect = w / h; e.c.updateProjectionMatrix(); },
    gest(g) { abans = foto(); actual = g; return dur(); },
    pinta(t) { aplica(t); e.r.render(e.s, e.c); return t < dur(); },
    async vesteix(n) {
      if (n.esquerra !== esquerra) { esquerra = n.esquerra; tot.scale.x = esquerra ? -1 : 1; }
      if (formaCos(n.avatar) === forma) { vestits++; cos.pinta(n.avatar); return; }
      const torn = ++vestits, nou = await creaCos(n.avatar);
      // Si mentrestant s'ha triat una altra cosa, aquest vestit ja no compta
      if (torn !== vestits) { nou.llenca(); return; }
      await e.r.compileAsync(nou.grup, e.c, e.s).catch(() => {}); if (torn !== vestits) { nou.llenca(); return; }
      const vell = cos; persona.remove(vell.grup); posaCos(nou, n.avatar); persona.add(nou.grup); midaPal(); abans = null; vell.llenca();
    },
    info: () => ({ dibuixos: e.r.info.render.calls, triangles: e.r.info.render.triangles }),
    llenca() { vestits++; bosses.forEach((b) => b.llenca()); pal.llenca(); for (const m of [bola, tee]) { m.geometry.dispose(); m.material.dispose(); } cos.llenca(); e.llenca(); },
  };
}

/** Una imatge transparent del golfista, per a les pantalles que no necessiten el 3D. */
export async function retrata(o: Opcions, p: Pla, g: Gest, w: number, h: number): Promise<Blob> {
  const c = document.createElement('canvas'), f = await creaFigura(c, { ...o, ambBossa: p === 'cos' });
  try { f.mida(w, h); f.enquadra(p, w / h); f.gest(g); f.pinta(g === 'celebra' ? 0.75 : 1); return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('retrat'))), 'image/png')); } finally { f.llenca(); (c.getContext('webgl2') ?? null)?.getExtension('WEBGL_lose_context')?.loseContext(); }
}
