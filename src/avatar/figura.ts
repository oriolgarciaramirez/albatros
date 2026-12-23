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
import { DURADA, moment, posturaSwing } from './swing';

export type Gest = 'repos' | 'swing' | 'celebra';
export type Pla = 'cos' | 'bust' | 'sol';
export type Opcions = { avatar: Avatar; pals: Pal[]; bossa: { c1: string; c2: string }; esquerra: boolean; ambBossa?: boolean };
export type FiguraViva = {
  camera: T.PerspectiveCamera; centre: T.Vector3; enquadra: (p: Pla, aspecte: number) => void; mida: (w: number, h: number, dpr?: number) => void;
  /** Comença un gest. Retorna quant dura, en segons */
  gest: (g: Gest) => number; /** Pinta l'instant t (en segons des de l'inici del gest). Retorna si encara es mou */ pinta: (t: number) => boolean;
  /** Canvia d'aspecte sense refer l'escena: els colors, a l'instant; el cabell, la complexió o la barba, només el cos */ vesteix: (o: Opcions) => Promise<void>; /** Dibuixos i triangles de l'última imatge, per a les mesures */ info: () => { dibuixos: number; triangles: number }; llenca: () => void;
};
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const DUR: Record<Gest, number> = { repos: 40, swing: 0.7 + DURADA.pujada + DURADA.baixada + DURADA.final + 1.5, celebra: 3.4 };

/** El golfista sencer: cos, pal a la mà, bossa amb els pals de l'usuari i els tres gestos. */
export async function creaFigura(canvas: HTMLCanvasElement, o: Opcions): Promise<FiguraViva> {
  // El cos primer: si no hi ha connexió i no és a la memòria, no s'obre cap context gràfic
  let cos!: Cos, R!: Cos['repos'], es!: Esquelet, k = 1, sh!: T.Vector3, sl!: T.Vector3, ossos: T.Bone[] = [], arrel!: T.Bone, forma = '', esquerra = o.esquerra, abans: { q: Map<string, T.Quaternion>; r: T.Vector3; g: T.Vector3; v: T.Quaternion } | null = null;
  const posaCos = (c: Cos, a: Avatar) => { cos = c; R = c.repos; es = new Esquelet(c); k = R.cap!.y / 16; sh = R['bra.R']!; sl = R['bra.L']!; ossos = Object.values(c.ossos); arrel = c.ossos.arrel!; forma = formaCos(a); };
  posaCos(await creaCos(o.avatar), o.avatar);
  const e = creaEscena(canvas, true), tot = new T.Group(), persona = new T.Group(); persona.add(cos.grup); tot.add(persona); e.s.add(tot);
  const driver = o.pals.find((p) => p.actiu && p.tipus === 'driver'), bosses: { llenca: () => void }[] = [];
  const palSencer = creaPal('driver', driver?.loft ?? 10, driver?.colors ?? {}, true), pal = { ...fusiona(palSencer.grup), llarg: palSencer.llarg }; persona.add(pal.grup); bosses.push(palSencer, pal);
  // El pal es fa a mida de la figura: a la posada inicial, el cap toca a terra
  const midaPal = () => { const x = posturaSwing(cos, 0); pal.grup.scale.setScalar(x.grip.y / -x.vara.y / (pal.llarg + 0.15)); }; midaPal();
  if (o.ambBossa !== false) {
    const b = creaBossa(o.bossa.c1, o.bossa.c2, true); b.grup.position.set(4.5, 0, -0.9); b.grup.rotation.set(-0.12, -0.3, 0); b.grup.scale.setScalar(0.9); bosses.push(b);
    const l = ordenaBossa(o.pals).filter((p) => p.id !== driver?.id); l.forEach((p, i) => { const x = creaPal(p.tipus, p.loft, p.colors ?? {}, true), q = llocVentall(i, l.length); x.grup.position.copy(q.p); x.grup.quaternion.copy(q.q); b.grup.add(x.grup); bosses.push(x); });
    const f = fusiona(b.grup); tot.add(f.grup); bosses.push(f);
  }
  // Esquerrà: tota l'escena és el mirall de la d'un dretà, guant inclòs
  tot.scale.x = o.esquerra ? -1 : 1;

  const eix = V(0.02, 0.8, -0.6).normalize(), AVALL = V(0, -1, 0);
  type Quadre = { p: Postura; grip: T.Vector3; vara: T.Vector3 };
  // En repòs: respira, canvia el pes de cama i mira el camp, amb ritmes que no coincideixen mai
  const repos = (t: number): Quadre => {
    const r = Math.sin(t * 1.35) * 0.5 + 0.5, m = Math.sin(t * 0.52) * 0.7 + Math.sin(t * 0.83 + 1.1) * 0.3, mi = Math.tanh(Math.sin(t * 0.41 + 0.4) * 2.2) - Math.tanh(Math.sin(0.4) * 2.2), g = V(sh.x * 1.12, sh.y - 2.55 * k + r * 0.05, 2.1 * k);
    return { p: { maluc: V(-0.12 + m * 0.13, -0.1 - Math.abs(m) * 0.02, 0), malucGir: new T.Euler(0, 0.05 + m * 0.02, 0.015 + m * 0.028), tronc: new T.Euler(-0.012 - 0.018 * r, -0.06 + mi * 0.03, -0.02 - m * 0.022), mira: new T.Euler(-0.02 - 0.012 * r + 0.02 * mi, 0.15 + mi * 0.2, 0.012 * m - 0.015 * mi), peus: [{ x: R['peu.L']!.x * 0.62, z: 0.2, gir: 0.26, talo: 0 }, { x: R['peu.R']!.x * 0.62, z: -0.05, gir: 0.2, talo: 0 }],
      mans: [{ punt: V(sl.x + 0.85, sl.y - 5.6 * k + r * 0.04, 0.7), eix: V(-0.1, -0.25, 1).normalize(), dits: V(0.1, -1, -0.05) }, { punt: g, eix: eix.clone(), dits: V(0.35, 0.45, 0.75), colze: V(-0.55, -1, -0.25) }] }, grip: g.clone().addScaledVector(eix, -0.9), vara: eix };
  };
  const swing = (t: number): Quadre => { const x = posturaSwing(cos, moment(t - 0.7)); return { p: x.postura, grip: x.grip, vara: x.vara }; };
  /** Puny enlaire amb dos cops curts, amb el pal a l'espatlla */
  const celebra = (t: number): Quadre => {
    const u = Math.min(1, t / 0.4), s = u * u * (3 - 2 * u), cop = Math.exp(-((t - 0.6) ** 2) / 0.01) + Math.exp(-((t - 0.98) ** 2) / 0.01), salt = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.08) / 0.5)) * Math.PI)) * 0.6, q = repos(0);
    const puny = V(sl.x + 0.9 + 0.55 * s, sl.y - 5.6 * k + s * (8.1 * k - cop * 1.1), 0.7 + 0.8 * s);
    return { p: { ...q.p, maluc: V(-0.1 * s, -0.12 - cop * 0.1 + salt, 0), malucGir: new T.Euler(0, 0.05 + 0.1 * s, 0.015 - 0.04 * s), tronc: new T.Euler(-0.08 * s, 0.08 * s, -0.02 - 0.05 * s), mira: new T.Euler(-0.16 * s, 0.12 * s, 0.05 * s), mans: [{ punt: puny, eix: V(0.25 + 0.65 * s, 0.05, 1 - 0.8 * s).normalize(), dits: V(0.05, s * 2 - 1, -0.05), colze: V(1, -0.6, -0.15) }, q.p.mans[1]!] }, grip: q.grip, vara: q.vara };
  };
  const QUADRES: Record<Gest, (t: number) => Quadre> = { repos, swing, celebra };
  let actual: Gest = 'repos', vestits = 0;
  const foto = () => ({ q: new Map(ossos.map((b) => [b.name, b.quaternion.clone()])), r: arrel.position.clone(), g: pal.grup.position.clone(), v: pal.grup.quaternion.clone() });
  const aplica = (t: number) => {
    const x = QUADRES[actual](t); es.aplica(x.p); if (x.p.maluc.y > 0) arrel.position.y = R.arrel!.y + x.p.maluc.y;
    pal.grup.position.copy(x.grip); pal.grup.quaternion.setFromUnitVectors(AVALL, x.vara);
    // Parpelleja a estones i somriu quan ho celebra
    const c = (t * 0.27) % 1, d = ((t + 1.9) * 0.173) % 1, ull = Math.max(...[c, d].map((q, i) => { const w = q / (i ? 0.173 : 0.27); return w > 0.6 && w < 0.78 ? Math.sin(((w - 0.6) / 0.18) * Math.PI) : 0; })); cos.cara(ull, actual === 'celebra' ? Math.min(1, t / 0.35) : actual === 'swing' ? Math.max(0, Math.min(1, (t - 2.6) / 0.5)) * 0.7 : 0.42);
    // Entre un gest i l'altre es fon en mig segon: mai un salt
    const f = Math.min(1, t / 0.5), w = f * f * (3 - 2 * f); if (abans && w < 1) { for (const b of ossos) b.quaternion.copy(abans.q.get(b.name)!.clone().slerp(b.quaternion, w)); arrel.position.lerpVectors(abans.r, arrel.position.clone(), w); pal.grup.position.lerpVectors(abans.g, pal.grup.position.clone(), w); pal.grup.quaternion.copy(abans.v.clone().slerp(pal.grup.quaternion, w)); } else if (w >= 1) abans = null;
  };
  const centre = V(0, 7, 0);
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
    gest(g) { abans = foto(); actual = g; return DUR[g]; },
    pinta(t) { aplica(t); e.r.render(e.s, e.c); return t < DUR[actual]; },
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
    llenca() { vestits++; bosses.forEach((b) => b.llenca()); cos.llenca(); e.llenca(); },
  };
}

/** Una imatge transparent del golfista, per a les pantalles que no necessiten el 3D. */
export async function retrata(o: Opcions, p: Pla, g: Gest, w: number, h: number): Promise<Blob> {
  const c = document.createElement('canvas'), f = await creaFigura(c, { ...o, ambBossa: p === 'cos' });
  try { f.mida(w, h); f.enquadra(p, w / h); f.gest(g); f.pinta(g === 'celebra' ? 0.75 : 1); return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('retrat'))), 'image/png')); } finally { f.llenca(); (c.getContext('webgl2') ?? null)?.getExtension('WEBGL_lose_context')?.loseContext(); }
}
