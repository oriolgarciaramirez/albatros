import { describe, expect, it } from 'vitest';
import { activitat, afegeixPas, classificacio, cronologia, desfaPas, ordreTee, posaAlDia, type Rastre } from '../src/lib/activitat';
import { ambJugadors, calEnviar, clau, llegeixCodi, nouCodi, presencia, reanomena, reconcilia, resol, type Base, type JugadorDirecte, type Resultat } from '../src/lib/directe';
import { ambResultat, troba } from '../src/lib/ronda';
import { textPartida } from '../src/lib/partida';
import type { Ronda } from '../src/tipus';

const T0 = Date.UTC(2026, 11, 23, 9), iso = (min: number) => new Date(T0 + min * 60_000).toISOString();
const forats = Array.from({ length: 9 }, (_, i) => ({ numero: i + 1, par: 4, handicap: i + 1, metresPerTee: {}, posicions: null }));
const ronda = (o: Partial<Ronda> = {}): Ronda => ({ id: 'r', data: iso(0), comencada: iso(0), campId: 'x', recorregutId: 'x-1', teeId: 't', modalitat: 'stableford', percentatge: 100, handicapJoc: 0, handicapCamp: 0, hiUsat: null, competicio: false, foratsJugats: forats.map((f) => f.numero), jugadors: [{ id: 'anna', nom: 'Anna', hi: null, handicapJoc: 0, jo: true }, { id: 'pau', nom: 'Pau', hi: null, handicapJoc: 0, jo: false }], resultatsPerForat: [], cops: [], notes: '', estat: 'en_curs', foratActual: 1, acabada: null, copia: { campNom: 'X', tipus: 'golf', municipi: '', lat: 41, lng: 1, recorregut: { id: 'x-1', forats, tees: [] }, tee: { id: 't', nom: '', metres: null, par: 36, courseRating: null, slope: null } }, ...o }) as unknown as Ronda;
const posa = (r: Ronda, j: string, f: number, cops: number, min = f * 12) => ambResultat(r, j, f, { cops, quan: iso(min) });
const rem = (j: string, f: number, c: number | null, v = 1, o: Partial<Resultat> = {}): Resultat => ({ j, f, c, a: false, p: null, per: j, v, q: null, ...o });
const B = (...l: Resultat[]): Base => Object.fromEntries(l.map((x) => [clau(x.j, x.f), x]));

describe('reconciliació de la targeta en directe', () => {
  it('el que apunto es puja, i el que apunten els altres arriba', () => {
    const r = posa(ronda(), 'anna', 1, 4), x = reconcilia(r, {}, B(rem('pau', 1, 5)), 'anna');
    expect(x.puja).toMatchObject([{ j: 'anna', f: 1, c: 4, v: 1, per: 'anna' }]); expect(troba(x.ronda, 'pau', 1)!.cops).toBe(5); expect(x.discrepancies).toEqual([]);
  });
  it('un cop reconciliat, tornar-hi no puja ni canvia res', () => { const r = posa(ronda(), 'anna', 1, 4), m = B(rem('anna', 1, 4)), x = reconcilia(r, m, m, 'anna'); expect(x).toMatchObject({ puja: [], discrepancies: [], canvia: false }); expect(x.ronda).toBe(r); });
  it('corregir un resultat ja pujat puja la versió següent', () => { const m = B(rem('anna', 1, 4, 3)); expect(reconcilia(posa(ronda(), 'anna', 1, 5), m, m, 'anna').puja).toMatchObject([{ c: 5, v: 4 }]); });
  it('esborrar un resultat també es puja', () => { const m = B(rem('anna', 1, 4)); expect(reconcilia(ambResultat(ronda(), 'anna', 1, { cops: null }), m, m, 'anna').puja).toMatchObject([{ c: null, a: false, v: 2 }]); });
  it('si la targeta no té l\'entrada, no és que algú l\'hagi esborrat: es recupera, mai es puja un esborrat', () => { const m = B(rem('pau', 8, 4)), x = reconcilia(ronda(), m, m, 'anna'); expect(x.puja).toEqual([]); expect(troba(x.ronda, 'pau', 8)!.cops).toBe(4); });
  it('desfer un resultat ja pujat l\'esborra per a tothom', () => { const abans = ronda({ directe: { codi: 'X', uid: 'anna', amo: true, posicio: false } }), despres = posa(abans, 'anna', 1, 4), m = B(rem('anna', 1, 4)), d = desfaPas(despres, abans, despres); expect(reconcilia(d, m, m, 'anna').puja).toMatchObject([{ c: null, v: 2 }]); });
  it('obrir la targeta mentre arriba un resultat no el perd', () => { const llegida = ronda(), bd = posa(llegida, 'pau', 1, 5), ara = posa(llegida, 'anna', 1, 4), x = posaAlDia(ara, llegida, bd); expect(troba(x, 'pau', 1)!.cops).toBe(5); expect(troba(x, 'anna', 1)!.cops).toBe(4); expect(posaAlDia(llegida, llegida, bd)).toBe(bd); });
  it('dos telèfons apunten el mateix alhora: no hi ha cap conflicte', () => { const x = reconcilia(posa(ronda(), 'pau', 2, 5), {}, B(rem('pau', 2, 5)), 'anna'); expect(x.puja).toEqual([]); expect(x.discrepancies).toEqual([]); expect(x.base[clau('pau', 2)]!.v).toBe(1); });
  it('apunten coses diferents: no guanya ningú fins que algú decideix', () => {
    const r = posa(ronda(), 'pau', 2, 4), m = B(rem('pau', 2, 5)), x = reconcilia(r, {}, m, 'anna');
    expect(x.discrepancies).toMatchObject([{ j: 'pau', f: 2, meu: { c: 4 }, seu: { c: 5 }, per: 'pau' }]); expect(x.puja).toEqual([]); expect(troba(x.ronda, 'pau', 2)!.cops).toBe(4);
    const seu = resol(r, x.base, m, clau('pau', 2), false); expect(troba(seu.ronda, 'pau', 2)!.cops).toBe(5); expect(reconcilia(seu.ronda, seu.base, m, 'anna')).toMatchObject({ puja: [], discrepancies: [] });
    const meu = resol(r, x.base, m, clau('pau', 2), true); expect(reconcilia(meu.ronda, meu.base, m, 'anna').puja).toMatchObject([{ c: 4, v: 2 }]);
  });
  it('els putts que un no sap no són cap discrepància', () => { const x = reconcilia(posa(ronda(), 'pau', 2, 5), {}, B(rem('pau', 2, 5, 1, { p: 2 })), 'anna'); expect(x.discrepancies).toEqual([]); expect(troba(x.ronda, 'pau', 2)!.putts).toBe(2); });
  it('sense connexió s\'acumula, i en tornar surt tot de cop', () => { let r = ronda(); for (let f = 1; f <= 9; f++) r = posa(r, 'anna', f, 4); expect(reconcilia(r, {}, B(rem('pau', 1, 3), rem('pau', 2, 4)), 'anna').puja).toHaveLength(9); });
  it('ignora jugadors i forats que no són de la partida', () => expect(reconcilia(ronda(), {}, B(rem('intrus', 1, 1), rem('pau', 14, 1)), 'anna').canvia).toBe(false));
  it('simulació: tres telèfons amb talls i ordre a l\'atzar acaben iguals', () => {
    let s = 5; const atz = () => (s = (s * 16807) % 2147483647) / 2147483647, ids = ['anna', 'pau', 'mar'], js = ids.map((id) => ({ id, nom: id, hi: null, handicapJoc: 0 }));
    for (let volta = 0; volta < 40; volta++) {
      let nuvol: Base = {}; const T = ids.map((id) => ({ id, r: ronda({ jugadors: js.map((j) => ({ ...j, jo: j.id === id })) }), base: {} as Base }));
      const sinc = (t: (typeof T)[number]) => { for (let k = 0; k < 6; k++) { const x = reconcilia(t.r, t.base, nuvol, t.id); t.r = x.ronda; t.base = x.base; if (x.discrepancies.length) { const q = resol(t.r, t.base, nuvol, x.discrepancies[0]!.clau, atz() < 0.5); t.r = q.ronda; t.base = q.base; continue; } if (!x.puja.length) return; nuvol = { ...nuvol }; for (const p of x.puja) { const c = clau(p.j, p.f); if ((nuvol[c]?.v ?? 0) === p.v - 1) { nuvol[c] = p; t.base[c] = p; } } } };
      for (let n = 0; n < 60; n++) { const t = T[Math.floor(atz() * 3)]!; t.r = posa(t.r, ids[Math.floor(atz() * 3)]!, 1 + Math.floor(atz() * 9), 3 + Math.floor(atz() * 4)); if (atz() < 0.35) sinc(T[Math.floor(atz() * 3)]!); }
      for (let k = 0; k < 6; k++) T.forEach(sinc);
      const net = (r: Ronda) => r.resultatsPerForat.map((x) => `${x.jugadorId}${x.numero}:${x.cops}`).sort().join(); expect(new Set(T.map((t) => net(t.r))).size).toBe(1);
    }
  });
});

describe('grup, codis i presència', () => {
  it('el codi es llegeix escrit de qualsevol manera, i es rebutja si és dolent', () => { const c = nouCodi(); expect(c).toMatch(/^[A-HJKMNP-Z2-9]{8}$/); expect(llegeixCodi(` ${c.slice(0, 4).toLowerCase()} ${c.slice(4)} `)).toBe(c); expect(llegeixCodi(`https://x.github.io/albatros/#/directe/${c}`)).toBe(c); for (const m of ['', 'ABC', 'ABCDEFG0']) expect(llegeixCodi(m)).toBeNull(); });
  it('qui marxa hi continua si ja havia jugat, i si no, desapareix', () => {
    const l = (fora: boolean): JugadorDirecte[] => [{ id: 'anna', nom: 'Anna', hi: 10, hj: 9, fora: false, sense: false, ordre: 0 }, { id: 'pau', nom: 'Pau', hi: null, hj: 0, fora, sense: false, ordre: 1 }, { id: 'mar', nom: 'Mar', hi: 5, hj: 5, fora, sense: false, ordre: 2 }];
    expect(ambJugadors(ronda(), l(false), 'anna').jugadors.map((j) => j.nom)).toEqual(['Anna', 'Pau', 'Mar']); expect(ambJugadors(posa(ronda(), 'pau', 1, 4), l(true), 'anna').jugadors.map((j) => j.nom)).toEqual(['Anna', 'Pau']);
  });
  it('la targeta conserva els resultats en canviar d\'identificador', () => { const r = reanomena(posa(ronda(), 'anna', 1, 4), 'anna', 'uid1'); expect(troba(r, 'uid1', 1)!.cops).toBe(4); expect(r.jugadors[0]).toMatchObject({ id: 'uid1', jo: true }); });
  it('la posició s\'envia poc: moviment, canvi de forat o un batec', () => { const p = (t: number, f = 1, lat = 41) => ({ id: 'a', lat, lng: 1, p: 5, f, t }), d = (a: { lat: number | null }, b: { lat: number | null }) => Math.abs(a.lat! - b.lat!) * 111320; expect(calEnviar(null, p(0), d)).toBe(true); expect(calEnviar(p(0), p(20_000, 1, 41.001), d)).toBe(false); expect(calEnviar(p(0), p(31_000, 1, 41.001), d)).toBe(true); expect(calEnviar(p(0), p(31_000), d)).toBe(false); expect(calEnviar(p(0), p(61_000), d)).toBe(true); expect(calEnviar(p(0), p(6000, 2), d)).toBe(true); });
  it('sense senyal durant dos minuts i mig surt com a desconnectat', () => { const p = { id: 'a', lat: null, lng: null, p: null, f: 1, t: 0 }; expect([presencia(undefined, 0), presencia(p, 100_000), presencia(p, 200_000)]).toEqual(['mai', 'connectat', 'desconnectat']); });
});

describe('activitat de la volta', () => {
  it('temps, ritme i hora prevista surten dels forats acabats', () => { let r = ronda(); for (let f = 1; f <= 4; f++) r = posa(r, 'anna', f, 4, f * 15); const a = activitat(r, null, T0 + 70 * 60_000); expect(a).toMatchObject({ fets: 4, queden: 5, total: 9, ritme: 15, metres: null }); expect(a.previst).toBe(T0 + 135 * 60_000); expect(a.minuts.map((m) => m.minuts)).toEqual([15, 15, 15, 15]); });
  it('qui només mira no és cap jugador, i res no falla', () => { const r = posa(ronda({ jugadors: ronda().jugadors.map((j) => ({ ...j, jo: false })), modalitat: 'match' }), 'pau', 1, 4); expect(activitat(r, null, T0 + 9e5)).toMatchObject({ fets: 0, ritme: null }); expect(textPartida(posa(r, 'anna', 1, 5))).toMatch(/^Pau 1/); });
  it('amb un sol forat o sense hores no s\'inventa cap ritme', () => { expect(activitat(posa(ronda(), 'anna', 1, 4), null, T0 + 9e5).ritme).toBeNull(); const r = ronda({ resultatsPerForat: [1, 2, 3].map((n) => ({ jugadorId: 'anna', numero: n, cops: 4, aixecada: false, putts: null, carrer: null, girManual: null, bunker: null, penalitats: null, palSortida: null })) }); expect(activitat(r, null, T0 + 9e6)).toMatchObject({ ritme: null, previst: null, fets: 3 }); });
  it('la distància no compta el tremolor, les lectures dolentes ni els salts', () => {
    let r: Rastre = { rondaId: 'r', punts: [], metres: 0 }; const va = (lat: number, s: number, precisio = 5) => { const x = afegeixPas(r, { lat, lng: 1, precisio, quan: T0 + s * 1000 }); if (x) r = x; };
    va(41, 0); va(41.00003, 5); va(41.0002, 20); expect(r.metres).toBeCloseTo(22, 0); va(41.0004, 40, 60); expect(r.punts).toHaveLength(6); va(41.02, 45); expect(r.metres).toBeCloseTo(22, 0); va(41.0202, 65); expect(r.metres).toBeCloseTo(44, 0);
  });
  it('honor: menys cops al forat anterior; si empaten, el d\'abans', () => { let r = posa(posa(ronda(), 'anna', 1, 4), 'pau', 1, 3); expect(ordreTee(r, 2).map((j) => j.id)).toEqual(['pau', 'anna']); r = posa(posa(r, 'anna', 2, 4), 'pau', 2, 4); expect(ordreTee(r, 3).map((j) => j.id)).toEqual(['pau', 'anna']); expect(ordreTee(r, 1).map((j) => j.id)).toEqual(['anna', 'pau']); });
  it('classificació amb empats, i qui no ha jugat al final', () => { const r = posa(ronda(), 'pau', 1, 3); expect(classificacio(r).map((x) => [x.j.id, x.pos])).toEqual([['pau', 1], ['anna', 2]]); const e = posa(posa(ronda(), 'pau', 1, 4), 'anna', 1, 4); expect(classificacio(e).every((x) => x.pos === 1 && x.empat)).toBe(true); });
  it('cronologia del més nou al més antic', () => expect(cronologia(posa(posa(ronda(), 'anna', 1, 4), 'pau', 1, 5, 14)).map((x) => [x.tipus, x.jugador?.id])).toEqual([['forat', 'pau'], ['forat', 'anna'], ['inici', undefined]]));
  it('desfer un pas meu no s\'emporta el que ha arribat d\'un altre', () => { const abans = ronda(), despres = posa(abans, 'anna', 1, 4), ara = posa(despres, 'pau', 1, 5), d = desfaPas(ara, abans, despres); expect(troba(d, 'anna', 1)).toBeUndefined(); expect(troba(d, 'pau', 1)!.cops).toBe(5); });
});
