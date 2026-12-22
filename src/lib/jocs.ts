import type { Practica } from '../tipus';
import { tr } from './i18n';

export type Joc = { id: string; area: 'putts' | 'curt'; nom: string; text: string; tirades: string[]; opcions: { t: string; v: number }[]; /** Pes de cada tirada */ pes?: number[]; maxim: number; millor: 'alt' | 'baix' };
const rep = (l: string[], n: number) => l.flatMap((x) => Array.from({ length: n }, (_, i) => `${x} · ${i + 1}/${n}`));
export const jocs = (): Joc[] => [
  { id: 'escala', area: 'putts', nom: tr`Escala d'1, 2 i 3 metres`, text: tr`Cinc putts des de cada distància. Un putt fet val tants punts com metres.`, tirades: rep([tr`1 metre`, tr`2 metres`, tr`3 metres`], 5), pes: [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3], opcions: [{ t: tr`Dins`, v: 1 }, { t: tr`Fora`, v: 0 }], maxim: 30, millor: 'alt' },
  { id: 'distancia', area: 'putts', nom: tr`Control de distància`, text: tr`Deu putts de 10 metres, cadascun des d'un lloc diferent.`, tirades: rep([tr`10 metres`], 10), opcions: [{ t: tr`Dins`, v: 3 }, { t: tr`A menys d'1 m`, v: 2 }, { t: tr`A menys de 2 m`, v: 1 }, { t: tr`Més lluny`, v: 0 }], maxim: 30, millor: 'alt' },
  { id: 'rellotge', area: 'putts', nom: tr`El rellotge`, text: tr`Dotze putts d'1,2 metres, un des de cada hora al voltant del forat.`, tirades: Array.from({ length: 12 }, (_, i) => tr`Les ${i + 1}`), opcions: [{ t: tr`Dins`, v: 1 }, { t: tr`Fora`, v: 0 }], maxim: 12, millor: 'alt' },
  { id: 'approach20', area: 'curt', nom: tr`Approach de 20 metres`, text: tr`Deu boles des de 20 metres, amb el pal que vulguis.`, tirades: rep([tr`20 metres`], 10), opcions: [{ t: tr`A menys d'1 m`, v: 3 }, { t: tr`A menys de 2 m`, v: 2 }, { t: tr`A menys de 4 m`, v: 1 }, { t: tr`Més lluny`, v: 0 }], maxim: 30, millor: 'alt' },
  { id: 'par18', area: 'curt', nom: tr`Par 18`, text: tr`Nou posicions al voltant del green. Approach i putts fins a embocar: cada una és par 2.`, tirades: Array.from({ length: 9 }, (_, i) => tr`Posició ${i + 1}`), opcions: [1, 2, 3, 4, 5].map((v) => ({ t: String(v), v })), maxim: 18, millor: 'baix' },
  { id: 'wedges', area: 'curt', nom: tr`Escala de wedges`, text: tr`Dues boles a cada distància, de 40 a 80 metres.`, tirades: rep([40, 50, 60, 70, 80].map((m) => tr`${m} metres`), 2), opcions: [{ t: tr`A menys de 5 m`, v: 3 }, { t: tr`A menys de 10 m`, v: 2 }, { t: tr`Al green`, v: 1 }, { t: tr`Fora`, v: 0 }], maxim: 30, millor: 'alt' },
];
export const puntua = (j: Joc, v: number[]) => v.reduce((s, x, i) => s + x * (j.pes?.[i] ?? 1), 0);
export function historial(j: Joc, l: Practica[]) {
  const p = l.filter((x) => x.joc === j.id && x.punts !== null).sort((a, b) => a.quan.localeCompare(b.quan)), v = p.map((x) => x.punts!);
  return { partides: p, millor: v.length ? (j.millor === 'alt' ? Math.max(...v) : Math.min(...v)) : null, mitjana: v.length ? v.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, v.length) : null };
}
