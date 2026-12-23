import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import type { Gest, Opcions, Pla } from '../avatar/figura';
import { avatarDe } from '../avatar/tipus';
import type { Llum } from '../paisatge/cel';
import type { Camp, Pal, Perfil, Posicions, Ronda } from '../tipus';
import { bd } from './bd';
import { COLORS_BOSSA } from './colorsPal';
import { ordenaBossa } from './ordreBossa';

/**
 * El golfista és en 3D, però gairebé enlloc no cal dibuixar-lo en viu: se'n fa un retrat un sol cop, es desa al telèfon
 * i les pantalles l'ensenyen com una imatge. Three.js només es carrega quan falta un retrat o a la pantalla del golfista.
 */
export type Retrat = 'inici' | 'cara' | 'celebra';
const MENES: Record<Retrat, { pla: Pla; gest: Gest; w: number; h: number }> = { inici: { pla: 'cos', gest: 'repos', w: 560, h: 640 }, cara: { pla: 'bust', gest: 'repos', w: 240, h: 240 }, celebra: { pla: 'sol', gest: 'celebra', w: 480, h: 640 } };
const VERSIO = 3;
export const opcionsFigura = (p: Perfil, pals: Pal[]): Opcions => ({ avatar: avatarDe(p), pals, bossa: { c1: p.bossa?.c1 ?? COLORS_BOSSA.c1, c2: p.bossa?.c2 ?? COLORS_BOSSA.c2 }, esquerra: !!p.esquerra });
export const signatura = (o: Opcions): string => JSON.stringify([VERSIO, o.avatar, o.bossa, o.esquerra, ordenaBossa(o.pals).map((p) => [p.tipus, p.loft, p.colors])]);

const enCurs = new Map<string, Promise<string | null>>();
const aDades = (b: Blob) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = () => no(f.error); f.readAsDataURL(b); });
export async function retrat(clau: Retrat, o: Opcions): Promise<string | null> {
  const s = signatura(o), k = clau + s, desat = await bd.retrats.get(clau).catch(() => undefined);
  if (desat?.signatura === s) return desat.dades;
  let p = enCurs.get(k);
  if (!p) {
    const m = MENES[clau];
    // Un de sol cada vegada: cada retrat obre un context gràfic
    const cua = [...enCurs.values()].at(-1) ?? Promise.resolve(null);
    p = cua.then(async () => { const { retrata } = await import('../avatar/figura'); const dades = await aDades(await retrata(o, m.pla, m.gest, m.w, m.h)); await bd.retrats.put({ clau, signatura: s, dades }).catch(() => {}); return dades; }).catch(() => null).finally(() => enCurs.delete(k));
    enCurs.set(k, p);
  }
  return p;
}
/** El retrat desat, encara que sigui antic, i el nou quan estigui fet. null: encara no n'hi ha cap. */
export function useRetrat(clau: Retrat, perfil: Perfil): string | null {
  const x = useLiveQuery(() => bd.retrats.get(clau), [clau]), pals = useLiveQuery(() => bd.pals.toArray()), s = pals ? signatura(opcionsFigura(perfil, pals)) : null;
  useEffect(() => { if (!pals || !s) return; const id = setTimeout(() => void retrat(clau, opcionsFigura(perfil, pals)), 600); return () => clearTimeout(id); /* eslint-disable-next-line */ }, [clau, s]);
  return x?.dades ?? null;
}

export type EscenaPortada = { campId: string; camp: string; forat: number; par: number; pos: Posicions; meu: boolean };
const complet = (p: Posicions | null | undefined): p is Posicions => !!p?.tee && !!p.centre;
/** Quin forat surt a la portada: el que s'està jugant, un del camp preferit, cada dia un de diferent, o el d'un camp de mostra. */
export function triaEscena(enCurs: Ronda | undefined, pref: Camp[], camps: Camp[], dia: number): EscenaPortada | null {
  if (enCurs) { const f = enCurs.copia.recorregut.forats.find((x) => x.numero === enCurs.foratActual); if (f && complet(f.posicions)) return { campId: enCurs.campId, camp: enCurs.copia.campNom, forat: f.numero, par: f.par, pos: f.posicions, meu: true }; }
  const tria = (l: Camp[], meu: boolean) => { for (const c of l) { const fs = c.recorreguts.flatMap((r) => r.forats.filter((f) => complet(f.posicions) && f.par > 3)); if (fs.length) { const f = fs[dia % fs.length]!; return { campId: c.id, camp: c.nom, forat: f.numero, par: f.par, pos: f.posicions as Posicions, meu }; } } return null; };
  return tria(pref, true) ?? tria(camps.filter((c) => c.id === 'fontanals'), false);
}

/** Sense targeta gràfica, dibuixar un paisatge encallaria l'aparell: es queda el fons senzill. `portada=sempre` ho força a les proves. */
export const ambGrafica = (() => { let r: boolean | null = null; return () => (r ??= (() => { try { if (localStorage.getItem('portada') === 'sempre') return true; const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|software|basic render/i.test(n); } catch { return false; } })()); })();
const HORES: [number, Llum][] = [[6, 'vespre'], [10, 'mati'], [16, 'dia'], [19, 'tarda'], [24, 'vespre']];
export const llumAra = (h = new Date().getHours()): Llum => HORES.find(([f]) => h < f)![1];
const VERSIO_PAISATGE = 2;
export const signaturaPaisatge = (e: EscenaPortada, l: Llum) => JSON.stringify([VERSIO_PAISATGE, e.campId, e.pos.tee, e.pos.centre, l]);
/** La portada es dibuixa un cop per forat i hora del dia, i queda desada al telèfon. */
async function paisatge(e: EscenaPortada, llum: Llum): Promise<void> {
  const s = signaturaPaisatge(e, llum), desat = await bd.retrats.get('paisatge').catch(() => undefined);
  if (desat?.signatura === s || enCurs.has('paisatge') || !ambGrafica()) return;
  const p = (async () => {
    const [{ creaForat }, { carregaRelleu, carregaContorns, carregaArbres, liniaJoc }] = await Promise.all([import('../paisatge/forat'), import('./relleu')]);
    const [relleu, contorns, arbres] = await Promise.all([carregaRelleu(e.campId), carregaContorns(e.campId), carregaArbres(e.campId)]);
    if (!relleu) return null;
    const c = document.createElement('canvas'), f = creaForat(c, { relleu, contorns, arbres, pos: e.pos, linia: liniaJoc(e.pos, contorns, e.par) }, () => {}, { llum, lleuger: justet(), ambLinia: false, ambHerba: true, verd: true });
    // Sense connexió i sense ortofoto desada, la imatge no valdria la pena
    try { f.mida(900, 1240, 1); if (!(await f.llest)) return null; f.temps.value = 1; f.posaCam(f.vista('portada')); f.dibuixa(); const dades = c.toDataURL('image/jpeg', 0.86); await bd.retrats.put({ clau: 'paisatge', signatura: s, dades }); return dades; } finally { f.llenca(); }
  })().catch(() => null).finally(() => enCurs.delete('paisatge'));
  enCurs.set('paisatge', p); await p;
}
export function usePaisatge(e: EscenaPortada | null): string | null {
  const x = useLiveQuery(() => bd.retrats.get('paisatge')), l = llumAra(), s = e ? signaturaPaisatge(e, l) : null;
  useEffect(() => { if (!e || !s) return; const id = setTimeout(() => void paisatge(e, l), 900); return () => clearTimeout(id); /* eslint-disable-next-line */ }, [s]);
  // D'un altre camp no; del mateix amb una altra llum sí, mentre es fa la nova
  return x && e && (x.signatura === s || JSON.parse(x.signatura)[1] === e.campId) ? x.dades : null;
}

/** Mòbils amb poca memòria comencen amb la vista plana. L'usuari sempre pot canviar-ho. */
export const justet = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2;
