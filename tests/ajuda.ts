import type { Forat, Ronda } from '../src/tipus';
import { ambResultat } from '../src/lib/ronda';
export function ronda(o: Partial<Ronda> & { pars?: number[]; cr?: number | null; slope?: number | null } = {}): Ronda {
  const pars = o.pars ?? [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4];
  const forats: Forat[] = pars.map((par, i) => ({ numero: i + 1, par, handicap: i + 1, metresPerTee: { t: 100 * par }, posicions: null }));
  const par = pars.reduce((a, b) => a + b, 0);
  const tee = { id: 't', nom: 'Grogues', color: 'groc', genere: 'home' as const, courseRating: o.cr === undefined ? par : o.cr, slope: o.slope === undefined ? 113 : o.slope, par, metres: null };
  const { pars: _p, cr: _c, slope: _s, ...resta } = o;
  return {
    id: 'r', data: '2026-10-04T08:00:00.000Z', campId: 'c', recorregutId: 'rec', teeId: 't', modalitat: 'stableford', percentatge: 100, handicapJoc: 0, handicapCamp: 0, hiUsat: 0, competicio: false,
    foratsJugats: forats.map((f) => f.numero), jugadors: [{ id: 'jo', nom: 'Jo', hi: 0, handicapJoc: o.handicapJoc ?? 0, jo: true }], resultatsPerForat: [], cops: [], notes: '', estat: 'acabada', foratActual: 1, acabada: null,
    copia: { campNom: 'Prova', tipus: 'golf', municipi: 'X', lat: 41, lng: 2, recorregut: { id: 'rec', campId: 'c', nom: 'R', tipus: 'golf', dobleVolta: false, forats, tees: [tee], font: '', verificat: '', fontPosicions: null }, tee }, ...resta,
  };
}
export const jugaTot = (r: Ronda, sobre: number | ((i: number) => number)) => r.foratsJugats.reduce((a, n, i) => ambResultat(a, 'jo', n, { cops: r.copia.recorregut.forats[n - 1]!.par + (typeof sobre === 'number' ? sobre : sobre(i)) }), r);
