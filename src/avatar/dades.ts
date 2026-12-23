import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three';

type V3 = [number, number, number];
type Meta = { j: V3[]; ulls: { c: V3; r: number }[]; grip: { c: V3; eix: V3 }[]; cap: { ulls: V3; u: number; alt: number; darrere: number; davant: number; amp: number }; botons: V3[] };
type Cap = { v: number; ossos: string[]; pare: number[]; unitat: number; meta: Meta[]; parts: { n: string; v: number; t: number; tint?: 1; gest?: number }[] };
export type Figura = { ossos: string[]; pare: number[]; meta: Meta; parts: Record<string, BufferGeometry> };

export async function descomprimeix(r: Response): Promise<ArrayBuffer> {
  if (!r.ok || !r.body) throw new Error(String(r.status));
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const URL_AVATAR = `${import.meta.env.BASE_URL}avatar/v4/`;
const cau = new Map<string, Promise<ArrayBuffer>>();
const baixa = (nom: string) => { let p = cau.get(nom); if (!p) { p = fetch(`${URL_AVATAR}${nom}.bin`).then(descomprimeix); p.catch(() => cau.delete(nom)); cau.set(nom, p); } return p; };
export const avancaFigura = (nom: string) => void baixa(nom).catch(() => {});

/** Fitxer de peces: vegeu `escriu` i `codi` a eines/avatar/realista.py. Els enters van en diferències, amb els bytes baixos i alts separats. */
function obre(b: ArrayBuffer) { const mida = new DataView(b).getUint32(0, true); return { cap: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, mida))) as Cap, o: 4 + mida, u: new Uint8Array(b) }; }
function peces(b: ArrayBuffer, k: number[], quines: (n: string) => boolean): Record<string, BufferGeometry> {
  const { cap, o: o0, u } = obre(b), parts: Record<string, BufferGeometry> = {}; let o = o0;
  const salta = (n: number) => { const p = o; o += n; return p; };
  const enters = (n: number, ambSigne: boolean) => { const p = salta(n * 2), r = ambSigne ? new Int16Array(n) : new Uint16Array(n); let a = 0; for (let i = 0; i < n; i++) { a = (a + (u[p + i]! | (u[p + n + i]! << 8))) & 65535; r[i] = a; } return r; };
  const planar = (n: number, c: number) => { const p = salta(n * c), r = new Uint8Array(n * c); for (let e = 0; e < c; e++) for (let i = 0; i < n; i++) r[i * c + e] = u[p + e * n + i]!; return r; };
  for (const p of cap.parts) {
    const n = p.v;
    if (!quines(p.n)) { salta(n * 24 + (p.gest ?? 0) * n * 6 + n * 8 + p.t * 6 + n * 4 + n * 2 + (p.tint ? n * 4 : 0)); continue; }
    const pos = new Float32Array(n * 3);
    for (let m = 0; m < 4; m++) { const d = enters(n * 3, true), q = k[m]! * cap.unitat; if (q) for (let e = 0; e < 3; e++) for (let i = 0; i < n; i++) pos[i * 3 + e]! += d[e * n + i]! * q; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3));
    if (p.gest) { g.morphTargetsRelative = true; g.morphAttributes.position = Array.from({ length: p.gest }, () => { const d = enters(n * 3, true), f = new Float32Array(n * 3); for (let e = 0; e < 3; e++) for (let i = 0; i < n; i++) f[i * 3 + e] = d[e * n + i]! * cap.unitat; return new Float32BufferAttribute(f, 3); }); }
    g.setAttribute('skinIndex', new BufferAttribute(planar(n, 4), 4)); g.setAttribute('skinWeight', new BufferAttribute(planar(n, 4), 4, true));
    const tri = enters(p.t * 3, false), uv = enters(n * 2, false), un = enters(n, false), t2 = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { t2[i * 2] = uv[i]! / 32767; t2[i * 2 + 1] = uv[n + i]! / 32767; }
    g.setAttribute('uv', new BufferAttribute(t2, 2)); g.setIndex(new BufferAttribute(tri, 1));
    if (p.tint) g.setAttribute('tint', new BufferAttribute(planar(n, 4), 4, true));
    normals(g, un); parts[p.n] = g;
  }
  return parts;
}
/** Normals suaus: els punts repetits per culpa d'una costura de la textura comparteixen la mateixa (`un` diu quins són el mateix). */
function normals(g: BufferGeometry, un: ArrayLike<number>) {
  const p = g.attributes.position!.array, t = g.index!.array, n = p.length / 3, s = new Float32Array(n * 3), r = new Float32Array(n * 3);
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i]! * 3, b = t[i + 1]! * 3, c = t[i + 2]! * 3, x1 = p[b]! - p[a]!, y1 = p[b + 1]! - p[a + 1]!, z1 = p[b + 2]! - p[a + 2]!, x2 = p[c]! - p[a]!, y2 = p[c + 1]! - p[a + 1]!, z2 = p[c + 2]! - p[a + 2]!, nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    for (const v of [a, b, c]) { const q = un[v / 3]! * 3; s[q]! += nx; s[q + 1]! += ny; s[q + 2]! += nz; }
  }
  for (let i = 0; i < n; i++) { const q = un[i]! * 3, l = Math.hypot(s[q]!, s[q + 1]!, s[q + 2]!) || 1; r[i * 3] = s[q]! / l; r[i * 3 + 1] = s[q + 1]! / l; r[i * 3 + 2] = s[q + 2]! / l; }
  g.setAttribute('normal', new BufferAttribute(r, 3));
}
const pesos = (pes: number, muscul: number) => [1, Math.max(0, -pes), Math.max(0, pes), muscul];

/** Cos amb la complexió triada. `pes` va de -1 (prim) a 1 (robust); `muscul`, de 0 a 1. El cabell va en un fitxer a part. */
export async function carregaFigura(nom: string, pes: number, muscul: number, cabell: string | null, quines: (n: string) => boolean): Promise<Figura> {
  const [b, bc] = await Promise.all([baixa(nom), cabell ? baixa(`${nom}-${cabell}`) : null]), { cap } = obre(b), k = pesos(pes, muscul);
  const barreja = (f: (m: Meta) => number) => { const b0 = f(cap.meta[0]!); return b0 + [1, 2, 3].reduce((s, i) => s + k[i]! * (f(cap.meta[i]!) - b0), 0); };
  const v3 = (f: (m: Meta) => V3): V3 => [barreja((m) => f(m)[0]), barreja((m) => f(m)[1]), barreja((m) => f(m)[2])];
  const m0 = cap.meta[0]!, meta: Meta = {
    j: m0.j.map((_, i) => v3((m) => m.j[i]!)), ulls: m0.ulls.map((_, i) => ({ c: v3((m) => m.ulls[i]!.c), r: barreja((m) => m.ulls[i]!.r) })),
    grip: m0.grip.map((_, i) => ({ c: v3((m) => m.grip[i]!.c), eix: v3((m) => m.grip[i]!.eix) })), botons: m0.botons.map((_, i) => v3((m) => m.botons[i]!)),
    cap: { ulls: v3((m) => m.cap.ulls), u: barreja((m) => m.cap.u), alt: barreja((m) => m.cap.alt), darrere: barreja((m) => m.cap.darrere), davant: barreja((m) => m.cap.davant), amp: barreja((m) => m.cap.amp) },
  };
  const parts = peces(b, k, quines); if (bc) Object.assign(parts, peces(bc, k, () => true));
  return { ossos: cap.ossos, pare: cap.pare, meta, parts };
}
