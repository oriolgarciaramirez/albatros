/**
 * Textos en tres idiomes. La clau és el text en català, escrit tal qual al codi amb l'etiqueta tr`…`.
 * Els valors variables queden com {0}, {1}… `npm run textos` comprova que no en falti cap.
 */
import * as ES from '../textos/es';

export type Idioma = 'ca' | 'es' | 'en';
export const IDIOMES: { v: Idioma; t: string }[] = [{ v: 'ca', t: 'Català' }, { v: 'es', t: 'Castellano' }, { v: 'en', t: 'English' }];
const CLAU = 'idioma', TRIAT = 'idioma-triat';
type Dic = Record<string, string>;
// El castellà és l'idioma de sortida: va amb l'app i no s'ha d'esperar
const CARREGA: Record<Exclude<Idioma, 'ca'>, () => Promise<{ default: Dic; DADES: Dic }>> = { es: () => Promise.resolve(ES), en: () => import('../textos/en') };

let actual: Idioma = 'ca';
let dic: Dic = {}, dades: Dic = {};
/** Claus sense traducció trobades en marxa. Les proves comproven que quedi buit. */
export const falten = new Set<string>();

export const idioma = () => actual;
/** Format de números i dates de cada idioma */
export const local = () => ({ ca: 'ca-ES', es: 'es-ES', en: 'en-GB' })[actual];
export function idiomaDesat(): Idioma {
  // Fins a la 2.14 el català es desava encara que ningú no l'hagués triat: només compta si s'ha triat de debò
  try { const v = localStorage.getItem(CLAU); if (v === 'es' || v === 'en' || (v === 'ca' && localStorage.getItem(TRIAT))) return v; } catch { /* mode privat */ }
  return 'es';
}
let demanat = 0;
/** Amb mala cobertura, un idioma pot arribar després d'haver-ne triat un altre: sempre mana l'últim toc. */
export async function carregaIdioma(i: Idioma, triat = true) {
  const torn = ++demanat;
  const m = i === 'ca' ? { default: {}, DADES: {} } : await CARREGA[i]();
  if (torn !== demanat) return;
  dic = m.default; dades = m.DADES;
  actual = i;
  if (triat) try { localStorage.setItem(CLAU, i); localStorage.setItem(TRIAT, '1'); } catch { /* mode privat */ }
  document.documentElement.lang = i;
}
/** Els baixa abans que es demanin, perquè el canvi sigui immediat. */
export const preparaIdiomes = () => { for (const f of Object.values(CARREGA)) f().catch(() => {}); };
function busca(d: Dic, k: string): string {
  if (actual === 'ca') return k;
  const v = d[k];
  if (v === undefined) { falten.add(k); return k; }
  return v;
}
export function tr(s: TemplateStringsArray, ...v: unknown[]): string {
  let k = s[0]!;
  for (let i = 1; i < s.length; i++) k += `{${i - 1}}` + s[i];
  // Els espais dels extrems no formen part del text que es tradueix
  const a = k.match(/^\s*/)![0], b = k.length > a.length ? k.match(/\s*$/)![0] : '';
  return a + busca(dic, k.slice(a.length, k.length - b.length)).replace(/\{(\d+)\}/g, (_, n) => String(v[Number(n)] ?? '')) + b;
}
/** Textos que venen de les fitxes dels camps. Els noms propis són iguals en tots els idiomes i no hi surten. */
export const td = (s: string): string => (actual === 'ca' ? s : dades[s] ?? s);
if (import.meta.env?.MODE !== 'production' || __PROVES__) (globalThis as { __falten?: Set<string> }).__falten = falten;
