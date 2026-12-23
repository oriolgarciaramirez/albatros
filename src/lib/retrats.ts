import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import type { Gest, Opcions, Pla } from '../avatar/figura';
import { avatarDe } from '../avatar/tipus';
import type { Llum } from '../paisatge/cel';
import type { Pal, Perfil } from '../tipus';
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
/** Espera que el telèfon no tingui res més a fer i que ningú no toqui la pantalla: un retrat nou mai no ha d'encallar un gest */
function quanReposi(f: () => void): () => void {
  let id = 0, mort = false, ultim = performance.now(); const toc = () => { ultim = performance.now(); }, mou = ['touchstart', 'touchmove', 'scroll', 'pointerdown'] as const; mou.forEach((e) => addEventListener(e, toc, { passive: true }));
  const fi = () => { mort = true; clearTimeout(id); mou.forEach((e) => removeEventListener(e, toc)); }, mira = () => { if (mort) return; if (performance.now() - ultim < 700) { id = window.setTimeout(mira, 250); return; } fi(); if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 1500 }); else f(); };
  id = window.setTimeout(mira, 900); return fi;
}
/** El retrat desat, encara que sigui antic, i el nou quan estigui fet. null: encara no n'hi ha cap. */
export function useRetrat(clau: Retrat, perfil: Perfil): string | null {
  const x = useLiveQuery(() => bd.retrats.get(clau), [clau]), pals = useLiveQuery(() => bd.pals.toArray()), s = pals ? signatura(opcionsFigura(perfil, pals)) : null;
  useEffect(() => { if (!pals || !s) return; return quanReposi(() => void retrat(clau, opcionsFigura(perfil, pals))); /* eslint-disable-next-line */ }, [clau, s]);
  return x?.dades ?? null;
}

/** Sense targeta gràfica, dibuixar en 3D encallaria l'aparell. `portada=sempre` ho força a les proves. */
export const ambGrafica = (() => { let r: boolean | null = null; return () => (r ??= (() => { try { if (localStorage.getItem('portada') === 'sempre') return true; const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|software|basic render/i.test(n); } catch { return false; } })()); })();
const HORES: [number, Llum][] = [[6, 'vespre'], [10, 'mati'], [16, 'dia'], [19, 'tarda'], [24, 'vespre']];
export const llumAra = (h = new Date().getHours()): Llum => HORES.find(([f]) => h < f)![1];
/** Mòbils amb poca memòria comencen amb la vista plana. L'usuari sempre pot canviar-ho. */
export const justet = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2;
