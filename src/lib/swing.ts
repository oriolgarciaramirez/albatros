import { fins1 as n1, nombre } from './format';
import { tr } from './i18n';

/** Un fotograma: 33 punts del cos amb x (en alçades d'imatge), y (0 a dalt) i visibilitat. */
export type Fotograma = { t: number; p: [number, number, number][] };
export type VistaSwing = 'cara' | 'darrere';
export type Fases = { inici: number; dalt: number; impacte: number; final: number };
export type Confianca = 'alta' | 'mitjana' | 'baixa';
export type Observacio = { id: string; titol: string; valor: string; text: string; confianca: Confianca; estat: 'be' | 'mira' | 'info'; exercici: string | null; t: number };
export type AnalisiSwing = { fases: Fases; obs: Observacio[]; noMesurat: string[]; fps: number | null; alcada: number };

const I = { nas: 0, orL: 7, orR: 8, esL: 11, esR: 12, coL: 13, coR: 14, caL: 15, caR: 16, maL: 23, maR: 24, geL: 25, geR: 26, tuL: 27, tuR: 28 };
type P2 = { x: number; y: number };
const mig = (a: P2, b: P2): P2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), d = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
const pt = (f: Fotograma, i: number): P2 => ({ x: f.p[i]![0], y: f.p[i]![1] });
const vis = (f: Fotograma, ...is: number[]) => Math.min(...is.map((i) => f.p[i]![2]));
/** Mediana mòbil i després mitjana: treu salts d'un sol fotograma sense moure els pics */
function suavitza(v: number[]): number[] {
  const m = v.map((_, i) => { const w = v.slice(Math.max(0, i - 1), i + 2).sort((a, b) => a - b); return w[w.length >> 1]!; });
  return m.map((_, i) => { const w = m.slice(Math.max(0, i - 1), i + 2); return w.reduce((a, b) => a + b, 0) / w.length; });
}
const angle = (a: P2, b: P2, c: P2) => { const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y }; return (Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1)))) * 180) / Math.PI; };
export const mans = (f: Fotograma): P2 => { const a = f.p[I.caL]!, b = f.p[I.caR]!, s = a[2] + b[2] || 1; return { x: (a[0] * a[2] + b[0] * b[2]) / s, y: (a[1] * a[2] + b[1] * b[2]) / s }; };
/** Estatura a la imatge, a partir de cames i tronc (un 78 % de l'alçada) */
export const estatura = (f: Fotograma) => { const c = (m: number, g: number, t: number) => d(pt(f, m), pt(f, g)) + d(pt(f, g), pt(f, t)); return (Math.max(c(I.maL, I.geL, I.tuL), c(I.maR, I.geR, I.tuR)) + d(mig(pt(f, I.esL), pt(f, I.esR)), mig(pt(f, I.maL), pt(f, I.maR)))) / 0.78; };

/**
 * Fases a partir de l'alçada de les mans. La baixada és el moment en què les mans baixen més de pressa:
 * abans, el punt més alt és dalt de tot; després, el més baix és l'impacte. L'inici és quan les mans deixen d'estar quietes.
 */
export function fases(fs: Fotograma[]): Fases | null {
  if (fs.length < 12) return null;
  const y = suavitza(fs.map((f) => mans(f).y)), x = suavitza(fs.map((f) => mans(f).x)), t = fs.map((f) => f.t), n = fs.length, H = estatura(fs[Math.floor(n / 2)]!) || 1;
  const vy = y.map((_, i) => (i && i < n - 1 ? (y[i + 1]! - y[i - 1]!) / (t[i + 1]! - t[i - 1]! || 1e-3) : 0)), v = y.map((_, i) => (i && i < n - 1 ? Math.hypot(y[i + 1]! - y[i - 1]!, x[i + 1]! - x[i - 1]!) / (t[i + 1]! - t[i - 1]! || 1e-3) : 0));
  let m = 0; for (let i = 1; i < n; i++) if (vy[i]! > vy[m]!) m = i;
  if (vy[m]! < 0.6 * H) return null;
  let a = m; while (a > 1 && vy[a]! > 0) a--;
  let b = m; while (b < n - 2 && vy[b]! > 0) b++;
  // Instant exacte entre dos fotogrames: on la velocitat vertical passa per zero
  const zero = (i: number) => { const p = vy[i]!, q = vy[i + 1]!; return p === q ? t[i]! : t[i]! + Math.max(0, Math.min(1, p / (p - q))) * (t[i + 1]! - t[i]!); };
  // Llindar de quietud: una mica per sobre del tremolor del propi vídeo
  const terra = [...v.slice(1, a)].sort((p, q) => p - q)[Math.floor(a * 0.1)] ?? 0, quiet = Math.min(0.16 * H, Math.max(0.05 * H, terra * 3)); let k = a;
  while (k > 0 && v[k]! < Math.max(quiet, 0.16 * H)) k--; // pot haver-hi una pausa curta a dalt
  while (k > 0 && !(v[k]! < quiet && (k < 2 || v[k - 1]! < quiet))) k--;
  if (y[k]! - y[a]! < 0.15 * H) return null; // les mans no han pujat prou: no és un swing sencer
  let f = b; const top = Math.min(n - 1, b + Math.max(4, Math.round((b - a) * 4))); for (let i = b; i <= top; i++) if (y[i]! < y[f]!) f = i;
  return { inici: t[k]!, dalt: zero(a), impacte: zero(Math.max(0, b - 1)), final: t[f]! };
}
const prop = (fs: Fotograma[], t: number) => fs.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));

/** Mira només el que una càmera pot mesurar bé. Si el punt del cos no es veu prou, l'apartat queda sense mesurar. */
export function analitza(fs: Fotograma[], vista: VistaSwing, o: { esquerra?: boolean; fps?: number | null; alcadaCm?: number | null } = {}): AnalisiSwing | null {
  const f = fases(fs); if (!f) return null;
  const A = prop(fs, f.inici), T = prop(fs, f.dalt), M = prop(fs, f.impacte), H = estatura(A), obs: Observacio[] = [], no: string[] = [], fps = o.fps ?? null;
  const cm = (x: number) => (o.alcadaCm ? tr`uns ${Math.round((x / H) * o.alcadaCm)} cm` : tr`un ${n1((x / H) * 100)} % de la teva alçada`), rel = (x: number) => (x / H) * 100;
  const pujada = f.dalt - f.inici, baixada = f.impacte - f.dalt, ratio = pujada / baixada, lent = baixada > 0.55;
  if (baixada > 0.08 && pujada > 0.25) {
    const c: Confianca = fps !== null && fps >= 24 ? 'mitjana' : 'baixa';
    const be = ratio >= 2.4 && ratio <= 3.7;
    obs.push({ id: 'tempo', titol: tr`Tempo`, valor: `${n1(ratio)} : 1`, confianca: c, estat: be ? 'be' : 'mira', t: f.dalt,
      text: (lent ? tr`El vídeo sembla a càmera lenta, i per això només val la proporció.` : tr`Puges en ${n1(pujada)} s i baixes en ${nombre(baixada, 2)} s.`) + ' ' + (be ? tr`És a prop de 3 a 1, la proporció que se sol prendre com a referència.` : ratio < 2.4 ? tr`La pujada és curta respecte de la baixada. La referència habitual és 3 a 1.` : tr`La pujada és llarga respecte de la baixada. La referència habitual és 3 a 1.`),
      exercici: be ? null : tr`Fes 10 swings sense bola amb el metrònom de l'app: el segon so és dalt de tot i el tercer, l'impacte.` });
  } else no.push(tr`Tempo`);
  // Cap
  const cap = (x: Fotograma) => mig(pt(x, I.orL), pt(x, I.orR)), entre = fs.filter((x) => x.t >= f.inici && x.t <= f.impacte), okCap = entre.filter((x) => vis(x, I.nas) > 0.5).length > entre.length * 0.8;
  const maluc = (x: Fotograma) => mig(pt(x, I.maL), pt(x, I.maR)), okMal = entre.filter((x) => Math.max(x.p[I.maL]![2], x.p[I.maR]![2]) > 0.6).length > entre.length * 0.8;
  if (okCap) {
    const dx = suavitza(entre.map((x) => cap(x).x - cap(A).x)), dy = suavitza(entre.map((x) => cap(x).y - cap(A).y)), mx = Math.max(...dx.map(Math.abs)), my = Math.max(...dy.map(Math.abs)), g = Math.max(mx, my), be = rel(g) < 6;
    obs.push({ id: 'cap', titol: tr`Moviment del cap`, valor: cm(g), confianca: 'mitjana', estat: be ? 'be' : 'mira', t: f.dalt,
      text: mx >= my ? (vista === 'cara' ? tr`Entre l'inici i l'impacte, el cap es mou sobretot de costat.` : tr`Entre l'inici i l'impacte, el cap es mou sobretot endavant o endarrere.`) + ' ' + (be ? tr`És poc.` : tr`Un moviment petit és normal. Aquest és gran i fa més difícil tornar al mateix punt.`) : tr`Entre l'inici i l'impacte, el cap es mou sobretot amunt o avall.` + ' ' + (be ? tr`És poc.` : tr`Un moviment petit és normal. Aquest és gran i fa més difícil tornar al mateix punt.`),
      exercici: be ? null : tr`Posa el front a tocar d'una paret, sense pal, i fes el gir a poc a poc sense empènyer ni separar-te'n. 10 repeticions.` });
  } else no.push(tr`Moviment del cap`);
  const lat = o.esquerra ? -1 : 1; // a la imatge, de cara, un jugador dretà té l'objectiu a la dreta de la pantalla
  if (vista === 'cara') {
    if (okMal) {
      // Comprovat amb un swing sintètic: en girar, el model mou el centre dels malucs fins a 7 cm sense que es desplacin. Per això només s'informa
      const s = (maluc(T).x - maluc(A).x) * lat, i = (maluc(M).x - maluc(A).x) * lat, costat = (v: number) => (Math.abs(rel(v)) < 1.5 ? tr`al lloc` : v > 0 ? tr`${cm(v)} cap a l'objectiu` : tr`${cm(-v)} enrere`);
      obs.push({ id: 'malucs', titol: tr`Desplaçament dels malucs`, valor: tr`dalt, ${costat(s)}`, confianca: 'baixa', estat: 'info', t: f.dalt, text: tr`A l'impacte: ${costat(i)}.` + ' ' + tr`En girar, la mesura es pot desviar uns 7 cm. Serveix per comparar els teus vídeos entre ells, no com a xifra exacta.`, exercici: null });
    } else no.push(tr`Desplaçament dels malucs`);
    const okEs = vis(A, I.esL, I.esR) > 0.6, w0 = Math.abs(pt(A, I.esL).x - pt(A, I.esR).x), wt = Math.abs(pt(T, I.esL).x - pt(T, I.esR).x), h0 = Math.abs(pt(A, I.maL).x - pt(A, I.maR).x), ht = Math.abs(pt(T, I.maL).x - pt(T, I.maR).x);
    if (okEs && w0 > 0.08 * H) {
      const gir = (r: number) => Math.round((Math.acos(Math.max(0, Math.min(1, r))) * 180) / Math.PI / 5) * 5, e = gir(wt / w0), h = gir(ht / h0);
      obs.push({ id: 'rotacio', titol: tr`Rotació dalt de tot`, valor: tr`espatlles ${e}°, malucs ${h}°`, confianca: 'baixa', estat: 'info', t: f.dalt, text: tr`Es calcula per com s'estreny la silueta vista de cara. Pot fallar de 15° o més, i no distingeix més de 90°. Serveix per comparar els teus vídeos entre ells, no com a xifra exacta.`, exercici: null });
      const sep = d(pt(A, I.tuL), pt(A, I.tuR)) / w0, b2 = sep >= 0.9 && sep <= 2.1;
      if (vis(A, I.tuL, I.tuR) > 0.6) obs.push({ id: 'peus', titol: tr`Amplada dels peus`, valor: tr`${n1(sep)} vegades les espatlles`, confianca: 'mitjana', estat: b2 ? 'be' : 'mira', t: f.inici, text: b2 ? tr`Dins del que és habitual. Amb el driver convé més ample que amb un wedge.` : sep < 0.9 ? tr`Els peus són junts. Costa mantenir l'equilibri amb pals llargs.` : tr`Els peus són molt separats. Costa girar els malucs.`, exercici: b2 ? null : tr`Posa dos pals a terra a l'amplada de les espatlles i comprova que els turmells hi quedin a sobre abans de cada cop.` });
    } else no.push(tr`Rotació dalt de tot`, tr`Amplada dels peus`);
    const [es, co, ca] = o.esquerra ? [I.esR, I.coR, I.caR] : [I.esL, I.coL, I.caL];
    if (vis(T, es, co, ca) > 0.65) { const g = angle(pt(T, es), pt(T, co), pt(T, ca)), be = g >= 145; obs.push({ id: 'brac', titol: tr`Braç de davant dalt de tot`, valor: `${Math.round(g / 5) * 5}°`, confianca: 'mitjana', estat: be ? 'be' : 'mira', t: f.dalt, text: be ? tr`El braç queda força estirat (180° és recte del tot).` : tr`El colze es doblega bastant (180° és recte del tot). Un braç més estirat fa l'arc més ample i regular.`, exercici: be ? null : tr`Puja només fins on puguis mantenir el braç estirat, encara que el swing sigui més curt. 15 boles amb un ferro 9.` }); } else no.push(tr`Braç de davant dalt de tot`);
  } else {
    const tronc = (x: Fotograma) => { const a = maluc(x), b = mig(pt(x, I.esL), pt(x, I.esR)); return (Math.atan2(Math.abs(b.x - a.x), a.y - b.y) * 180) / Math.PI; };
    if (okMal) {
      const t0 = tronc(A), t1 = tronc(M), be = t0 >= 22 && t0 <= 52, dif = t0 - t1;
      const g = Math.max(A.p[I.geL]![2], A.p[I.geR]![2]) > 0.5 ? (A.p[I.geL]![2] > A.p[I.geR]![2] ? 180 - angle(pt(A, I.maL), pt(A, I.geL), pt(A, I.tuL)) : 180 - angle(pt(A, I.maR), pt(A, I.geR), pt(A, I.tuR))) : null;
      obs.push({ id: 'postura', titol: tr`Postura inicial`, valor: g === null ? tr`tronc ${Math.round(t0)}°` : tr`tronc ${Math.round(t0)}°, genolls ${Math.round(g)}°`, confianca: 'mitjana', estat: be ? 'be' : 'mira', t: f.inici, text: be ? tr`Inclinació del tronc dins del que és habitual, entre 25 i 50 graus segons el pal.` : t0 < 22 ? tr`El tronc és molt dret. Amb poca inclinació els braços no pengen lliures.` : tr`El tronc és molt inclinat. Carrega l'esquena i costa mantenir-ho.`, exercici: be ? null : tr`Posa un pal a l'esquena que toqui cap, esquena i còccix, i inclina't des dels malucs sense que se'n separi. 10 repeticions.` });
      const bd = dif <= 8 && dif >= -12;
      obs.push({ id: 'angle', titol: tr`Inclinació a l'impacte`, valor: Math.abs(dif) < 2 ? tr`igual que a l'inici` : dif >= 0 ? tr`${Math.round(dif)}° més dret` : tr`${Math.round(-dif)}° més inclinat`, confianca: 'mitjana', estat: bd ? 'be' : 'mira', t: f.impacte, text: bd ? tr`Mantens la inclinació des de l'inici fins a l'impacte.` : dif > 8 ? tr`T'aixeques abans de l'impacte. Sol canviar on toca la bola a la cara del pal.` : tr`T'ajups cap a la bola abans de l'impacte.`, exercici: bd ? null : tr`Fes swings amb el cul a tocar d'una cadira o d'una paret i mira de no perdre'n el contacte fins després de l'impacte. 10 repeticions.` });
      const cap_ = Math.sign(mans(A).x - maluc(A).x) || 1, av = (maluc(M).x - maluc(A).x) * cap_, b3 = rel(av) < 4;
      obs.push({ id: 'cadera', titol: tr`Malucs cap a la bola`, valor: rel(av) < 1 ? tr`gens` : cm(av), confianca: 'mitjana', estat: b3 ? 'be' : 'mira', t: f.impacte, text: b3 ? tr`Els malucs mantenen la distància amb la bola.` : tr`Els malucs s'acosten a la bola a la baixada i deixen menys espai als braços.`, exercici: b3 ? null : tr`Fes swings amb el cul a tocar d'una cadira o d'una paret i mira de no perdre'n el contacte fins després de l'impacte. 10 repeticions.` });
    } else no.push(tr`Postura inicial`, tr`Inclinació a l'impacte`, tr`Malucs cap a la bola`);
  }
  return { fases: f, obs, noMesurat: no, fps, alcada: H };
}
export const textConfianca = (c: Confianca) => ({ alta: tr`Confiança alta`, mitjana: tr`Confiança mitjana`, baixa: tr`Confiança baixa` })[c];
/** Ossos per dibuixar l'esquelet */
export const OSSOS: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
