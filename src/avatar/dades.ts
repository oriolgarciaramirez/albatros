import { BufferAttribute, BufferGeometry } from 'three';

type V3 = [number, number, number];
type Meta = { j: V3[]; ulls: { c: V3; r: number }[]; grip: { c: V3; eix: V3 }[]; cap: { ulls: V3; u: number; alt: number; darrere: number; davant: number; amp: number }; botons: V3[]; sivella: V3 };
type Cap = { ossos: string[]; pare: number[]; unitat: number; meta: Meta[]; parts: { n: string; v: number; t: number; tint?: 1 }[] };
export type Figura = { ossos: string[]; pare: number[]; meta: Meta; parts: Record<string, BufferGeometry> };

export async function descomprimeix(r: Response): Promise<ArrayBuffer> {
  if (!r.ok || !r.body) throw new Error(String(r.status));
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const cau = new Map<string, Promise<ArrayBuffer>>();
const baixa = (nom: string) => { let p = cau.get(nom); if (!p) { p = fetch(`${import.meta.env.BASE_URL}avatar/${nom}.bin`).then(descomprimeix); p.catch(() => cau.delete(nom)); cau.set(nom, p); } return p; };

/** Cos amb la complexió triada. `pes` va de -1 (prim) a 1 (robust); `muscul`, de 0 a 1. */
export async function carregaFigura(nom: string, pes: number, muscul: number, quines: (n: string) => boolean): Promise<Figura> {
  const b = await baixa(nom), mida = new DataView(b).getUint32(0, true);
  const cap = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, mida))) as Cap;
  const k = [1, Math.max(0, -pes), Math.max(0, pes), muscul];
  const barreja = (f: (m: Meta) => number) => { const b0 = f(cap.meta[0]!); return b0 + [1, 2, 3].reduce((s, i) => s + k[i]! * (f(cap.meta[i]!) - b0), 0); };
  const v3 = (f: (m: Meta) => V3): V3 => [barreja((m) => f(m)[0]), barreja((m) => f(m)[1]), barreja((m) => f(m)[2])];
  const m0 = cap.meta[0]!;
  const meta: Meta = {
    j: m0.j.map((_, i) => v3((m) => m.j[i]!)), ulls: m0.ulls.map((_, i) => ({ c: v3((m) => m.ulls[i]!.c), r: barreja((m) => m.ulls[i]!.r) })),
    grip: m0.grip.map((_, i) => ({ c: v3((m) => m.grip[i]!.c), eix: v3((m) => m.grip[i]!.eix) })), botons: m0.botons.map((_, i) => v3((m) => m.botons[i]!)), sivella: v3((m) => m.sivella),
    cap: { ulls: v3((m) => m.cap.ulls), u: barreja((m) => m.cap.u), alt: barreja((m) => m.cap.alt), darrere: barreja((m) => m.cap.darrere), davant: barreja((m) => m.cap.davant), amp: barreja((m) => m.cap.amp) },
  };
  let o = 4 + mida;
  const parts: Figura['parts'] = {};
  for (const p of cap.parts) {
    const n = p.v, d = [0, 1, 2, 3].map((i) => new Int16Array(b, o + i * n * 6, n * 3));
    o += n * 24;
    const ios = new Uint8Array(b, o, n * 4), pesos = new Uint8Array(b, o + n * 4, n * 4), tri = new Uint16Array(b, o + n * 8, p.t * 3);
    o += n * 8 + p.t * 6;
    const tint = p.tint ? new Uint8Array(b, o, n * 3) : null;
    if (tint) o += n * 3 + ((n * 3) % 2);
    if (!quines(p.n)) continue;
    const pos = new Float32Array(n * 3);
    for (let e = 0; e < 3; e++) for (let i = 0; i < n; i++) { const j = e * n + i; pos[i * 3 + e] = (d[0]![j]! + k[1]! * d[1]![j]! + k[2]! * d[2]![j]! + k[3]! * d[3]![j]!) * cap.unitat; }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('skinIndex', new BufferAttribute(ios, 4));
    g.setAttribute('skinWeight', new BufferAttribute(pesos, 4, true));
    if (tint) g.setAttribute('tint', new BufferAttribute(tint, 3, true));
    g.setIndex(new BufferAttribute(tri, 1));
    g.computeVertexNormals();
    // Coordenades de textura per embolcall: angle i alçada. Només es fan servir per a teixits i cabell
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = pos[i * 3]! * 0.9 + pos[i * 3 + 2]! * 0.9; uv[i * 2 + 1] = pos[i * 3 + 1]!; }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    parts[p.n] = g;
  }
  return { ossos: cap.ossos, pare: cap.pare, meta, parts };
}
