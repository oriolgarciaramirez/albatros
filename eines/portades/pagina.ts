// Dibuixa un forat real en 3D i en torna la imatge. Ho crida genera.mjs, dins d'un navegador
import { creaForat } from '../../src/paisatge/forat';
import { llegeixContorns, llegeixRelleu, liniaJoc } from '../../src/lib/relleu';
const obre = async (u: string) => new Response((await fetch(u)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
(window as unknown as { dibuixa: unknown }).dibuixa = async (camp: string, f: { par: number; posicions: never }, llum: 'tarda' | 'mati' | 'dia') => {
  const relleu = llegeixRelleu(await obre(`/relleu/${camp}.bin`)), rc = await fetch(`/contorns/${camp}.json`), contorns = rc.headers.get('content-type')?.includes('json') ? llegeixContorns(await rc.json()) : [], b = await obre(`/arbres/${camp}.bin`).catch(() => new ArrayBuffer(32)), v = new DataView(b), d = [0, 8, 16, 24].map((o) => v.getFloat64(o, true)), u = new Uint16Array(b, 32);
  const arbres = Array.from({ length: u.length / 3 }, (_, i) => ({ lng: d[1]! + u[i * 3]! * d[3]!, lat: d[0]! + u[i * 3 + 1]! * d[2]!, alt: u[i * 3 + 2]! / 10 })), pos = { obstacles: [], entrada: null, fons: null, ...(f.posicions as object) } as never, c = document.createElement('canvas');
  const e = creaForat(c, { relleu, contorns, arbres, pos, linia: liniaJoc(pos, contorns, f.par) }, () => {}, { llum, ambLinia: false, ambHerba: true, verd: true }); e.mida(900, 1240, 1); const n = await e.llest; e.temps.value = 1; e.r.toneMappingExposure *= 1.12; e.posaCam(e.vista('portada')); e.dibuixa(); const s = n ? c.toDataURL('image/jpeg', 0.95) : null; e.llenca(); return s;
};
