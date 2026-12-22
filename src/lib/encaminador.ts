import { useSyncExternalStore } from 'react';

/**
 * Encaminament amb hash (#/camps/terramar). GitHub Pages només serveix fitxers,
 * i així cap recàrrega ni enllaç compartit pot donar un 404.
 */
let profunditat = (history.state?.p as number | undefined) ?? 0;
let direccio: 'entra' | 'torna' | '' = '';
const oients = new Set<() => void>();
const llegeix = () => location.hash.replace(/^#/, '') || '/';
let actual = llegeix();
const scrolls = new Map<string, number>();

function canvi() {
  const nou = llegeix();
  if (nou === actual) return;
  scrolls.set(actual, scrollY);
  const p = (history.state?.p as number | undefined) ?? profunditat + 1;
  direccio = arrel(nou) !== arrel(actual) && ARRELS.includes(nou) ? '' : p < profunditat ? 'torna' : 'entra';
  if (history.state?.p === undefined) history.replaceState({ p }, '');
  profunditat = p;
  actual = nou;
  oients.forEach((f) => f());
  requestAnimationFrame(() => scrollTo(0, direccio === 'torna' || direccio === '' ? scrolls.get(nou) ?? 0 : 0));
}
addEventListener('popstate', canvi);
addEventListener('hashchange', canvi);

export const ARRELS = ['/', '/camps', '/jugar', '/estadistiques', '/bossa'];
export const arrel = (r: string) => '/' + (r.split('?')[0]!.split('/')[1] ?? '');
export const ves = (r: string, substitueix = false) => {
  if (r === actual) return;
  if (substitueix) history.replaceState({ p: profunditat }, '', '#' + r);
  else history.pushState({ p: profunditat + 1 }, '', '#' + r);
  canvi();
};
export function enrere(per_defecte: string) {
  if (profunditat > 0) history.back();
  else ves(per_defecte, true);
}
export const direccioActual = () => direccio;
export function useRuta() {
  const r = useSyncExternalStore((f) => { oients.add(f); return () => oients.delete(f); }, () => actual);
  const [cami = '/', q = ''] = r.split('?');
  return { ruta: r, parts: cami.split('/').filter(Boolean).map(decodeURIComponent), consulta: new URLSearchParams(q) };
}
