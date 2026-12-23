import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import camps from '../src/lib/camps-dades';
import Dexie from 'dexie';
import { Bd, bd, desaRonda, inicialitza } from '../src/lib/bd';
import { aplicaCorreccions, esOrientatiu, FILTRE_BUIT, filtraCamps, preuReferencia } from '../src/lib/camps';
import { esborraTot, exporta, importa, validaCopia } from '../src/lib/copia';
import { distancia, rumb, urlComArribarHi, ventRelatiu } from '../src/lib/geo';
import { data, euros, handicap, llegeixHandicap, llegeixNombre, mesosDes, nombre, respectePar } from '../src/lib/format';
import { codiTemps, llegeixResposta, puntCardinal, resumJoc } from '../src/lib/meteo';
import { evolucio } from '../src/lib/estadistiques';
import { ambResultat, doblaRecorregut, errorHandicaps } from '../src/lib/ronda';
import { jugaTot, ronda } from './ajuda';

describe('geografia', () => {
  it('distància i rumb', () => {
    expect(distancia({ lat: 41, lng: 2 }, { lat: 42, lng: 2 })).toBeCloseTo(111195, -1);
    expect(rumb({ lat: 41, lng: 2 }, { lat: 41.01, lng: 2 })).toBeCloseTo(0);
    expect(rumb({ lat: 41, lng: 2 }, { lat: 41, lng: 2.01 })).toBeCloseTo(90, 1);
  });
  it('vent: ve del nord i jugo cap al nord, en contra', () => {
    expect(ventRelatiu(0, 0).tipus).toBe('en contra');
    expect(ventRelatiu(180, 0).tipus).toBe('a favor');
    expect(ventRelatiu(90, 0)).toMatchObject({ tipus: 'lateral', costat: 'dreta' });
    expect(ventRelatiu(10, 100)).toMatchObject({ tipus: 'lateral', costat: 'esquerra' });
    expect(ventRelatiu(350, 10).tipus).toBe('en contra');
  });
  it('Com arribar-hi', () => expect(urlComArribarHi({ lat: 41.226856, lng: 1.781298 })).toBe('https://www.google.com/maps/dir/?api=1&destination=41.226856,1.781298'));
});
describe('format català', () => {
  it('nombres, dates i euros', () => {
    expect(nombre(1234.5, 1)).toBe('1.234,5');
    expect(euros(17.5)).toBe('17,50\u00a0€');
    expect(data('2026-12-05T10:00:00Z')).toBe('05/12/2026');
    expect(respectePar(-3)).toBe('−3');
    expect(handicap(-1.2)).toBe('+1,2');
  });
  it('entrada', () => {
    expect(llegeixNombre('18,4')).toBe(18.4);
    expect(llegeixHandicap('+1,2')).toBe(-1.2);
    expect(llegeixHandicap('')).toBeNull();
    expect(llegeixHandicap('60')).toBeNaN();
    expect(llegeixHandicap('abc')).toBeNaN();
  });
  it('mesos de verificació', () => { expect(mesosDes('2026-12-22', new Date('2027-06-21T12:00'))).toBe(5); expect(mesosDes('2026-12-22', new Date('2027-06-22T12:00'))).toBe(6); });
});
describe('camps', () => {
  const files = camps.map((camp) => ({ camp, metres: null, preu: preuReferencia(camp), preferit: false }));
  it('sense preu al final, mai com a zero', () => {
    const l = filtraCamps(files, FILTRE_BUIT, 'preu').map((f) => f.preu);
    const i = l.indexOf(null);
    expect(i).toBeGreaterThan(15);
    expect(l.slice(i).every((p) => p === null)).toBe(true);
    expect(l.slice(0, i).every((p) => p! > 0)).toBe(true);
    expect(l.slice(0, i)).toEqual(l.slice(0, i).sort((a, b) => a! - b!));
  });
  it('preu de referència: green fee general, no reduït', () => {
    const p = (id: string) => preuReferencia(camps.find((c) => c.id === id)!);
    expect(p('terramar')).toBe(140);
    expect(p('fontanals')).toBe(87);
    expect(p('costa-brava')).toBe(87);
    expect(p('pp-el-valles-golf')).toBe(22);
    // Preu d'una guia, no del club: serveix per ordenar, però es marca com a orientatiu
    expect(p('torremirona')).toBe(107);
    expect(esOrientatiu(camps.find((c) => c.id === 'torremirona')!)).toBe(true);
    expect(esOrientatiu(camps.find((c) => c.id === 'terramar')!)).toBe(false);
    expect(p('golf-lleida')).toBeNull();
  });
  it('cerca sense accents i filtres', () => {
    const cerca = (o: object) => filtraCamps(files, { ...FILTRE_BUIT, ...o }, 'nom').map((f) => f.camp.id);
    expect(cerca({ text: 'castelltercol' })).toEqual(['castelltercol']);
    expect(cerca({ provincia: 'Lleida', tipus: 'golf' })).toContain('aravell');
    expect(cerca({ preu: 20 }).length).toBeGreaterThan(0);
    expect(cerca({ km: 10 })).toEqual([]);
  });
  it('les correccions de posició manen sobre les dades', () => {
    const r = camps.find((c) => c.id === 'terramar')!.recorreguts[0]!;
    const x = aplicaCorreccions(r, [{ clau: '', recorregutId: r.id, numero: 1, posicions: { centre: { lat: 1, lng: 2 } }, quan: '' }]);
    expect(x.forats[0]!.posicions!.centre).toEqual({ lat: 1, lng: 2 });
    expect(x.forats[0]!.posicions!.tee).toEqual(r.forats[0]!.posicions!.tee);
    expect(x.forats[1]).toBe(r.forats[1]);
  });
});
describe('meteorologia', () => {
  const hores = Array.from({ length: 48 }, (_, i) => `2026-12-${22 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const j = { hourly: { time: hores, temperature_2m: hores.map((_, i) => i % 24), precipitation_probability: hores.map(() => 10), precipitation: hores.map(() => 0), wind_speed_10m: hores.map(() => 12), wind_gusts_10m: hores.map((_, i) => (i === 14 ? 62 : 20)), wind_direction_10m: hores.map((_, i) => (i % 2 ? 350 : 10)), weather_code: hores.map((_, i) => (i === 15 ? 95 : 1)) }, daily: { time: ['2026-12-22', '2026-12-23'], sunrise: ['2026-12-22T08:15', '2026-12-23T08:16'], sunset: ['2026-12-22T17:27', '2026-12-23T17:28'] } };
  const p = llegeixResposta('x', j);
  it('avisos de tempesta, ratxes i posta de sol', () => {
    const r = resumJoc(p, '2026-12-22T14:00', 4)!;
    expect(r.avisos).toHaveLength(3);
    expect(puntCardinal(r.direccio)).toBe('N'); // 350 i 10 fan nord, no sud
    expect(resumJoc(p, '2026-12-22T09:00', 4)!.avisos).toEqual([]);
  });
  it('fora de la previsió no inventa res', () => { expect(resumJoc(p, '2026-12-23T22:00', 4)).toBeNull(); expect(resumJoc(p, '2027-01-01T10:00', 4)).toBeNull(); });
  it('resposta trencada: error, no dades falses', () => { expect(() => llegeixResposta('x', { hourly: {} })).toThrow(); expect(codiTemps(999 - 1000).text).toBe('Sense dades'); });
});
describe('còpia de seguretat', () => {
  beforeEach(async () => { await esborraTot(); await inicialitza(); });
  it('exportar, esborrar i importar recupera les mateixes dades', async () => {
    await bd.rondes.add(jugaTot(ronda(), 1));
    await bd.preferits.add({ campId: 'terramar' });
    await bd.posicions.add({ clau: 'a:1', recorregutId: 'a', numero: 1, posicions: { centre: { lat: 41, lng: 2 } }, quan: '' });
    await bd.preus.add({ id: 'p', campId: 'terramar', concepte: 'x', importEur: 12.5, quan: '2026-12-22' });
    await bd.material.add({ id: 'm', categoria: 'boles', nom: 'Boles', quantitat: 12 });
    const abans = await exporta();
    const text = JSON.stringify(abans);
    await esborraTot();
    expect(await bd.rondes.count()).toBe(0);
    await importa(validaCopia(text));
    expect((await exporta()).dades).toEqual(abans.dades);
  });
  it('un fitxer dolent no toca res', async () => {
    const be = await exporta();
    for (const [t, m] of [['hola', /JSON/], ['{}', /no és una còpia/], [JSON.stringify({ ...be, versio: 9 }), /més nova/], [JSON.stringify({ ...be, dades: { ...be.dades, pals: undefined } }), /pals/], [JSON.stringify({ ...be, dades: { ...be.dades, rondes: [{ id: 'x' }] } }), /ronda 1/], [JSON.stringify({ ...be, dades: { ...be.dades, pals: [be.dades.pals[0], be.dades.pals[0]] } }), /registre 2/]] as const) expect(() => validaCopia(t)).toThrow(m);
    expect(await bd.pals.count()).toBe(14);
  });
});

describe('tancament sobtat de l\'app', () => {
  const m = new Map<string, string>();
  beforeEach(async () => {
    m.clear();
    (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    await esborraTot(); await inicialitza();
  });
  const nova = () => ambResultat({ ...ronda({ id: 'viva', estat: 'en_curs' }), foratActual: 10 }, 'jo', 9, { cops: 4, quan: '2026-10-04T10:00:00.000Z' });
  it('recupera l\'últim toc si IndexedDB no va arribar a escriure', async () => {
    await bd.rondes.add(ronda({ id: 'viva', estat: 'en_curs' }));
    m.set('ronda-pendent', JSON.stringify(nova()));
    await inicialitza();
    expect(await bd.rondes.get('viva')).toEqual(nova());
    expect(m.size).toBe(0);
  });
  it('escriu primer de manera síncrona i ho neteja en confirmar', async () => {
    await bd.rondes.add(ronda({ id: 'viva', estat: 'en_curs' }));
    const p = desaRonda(nova());
    expect(JSON.parse(m.get('ronda-pendent')!).foratActual).toBe(10);
    await p;
    expect(m.size).toBe(0);
  });
  it('no ressuscita rondes esborrades ni toca les acabades, i un text corrupte no bloqueja', async () => {
    m.set('ronda-pendent', JSON.stringify(nova()));
    await inicialitza();
    expect(await bd.rondes.count()).toBe(0);
    await bd.rondes.add(ronda({ id: 'viva', estat: 'acabada' }));
    m.set('ronda-pendent', JSON.stringify(nova()));
    await inicialitza();
    expect((await bd.rondes.get('viva'))!.estat).toBe('acabada');
    m.set('ronda-pendent', '{trencat');
    await inicialitza();
  });
});

describe('millores de l\'auditoria', () => {
  it('un preu de lloguer apuntat per l\'usuari no és el preu de jugar', () => {
    const c = camps.find((x) => x.id === 'terramar')!;
    expect(preuReferencia(c, [{ importEur: 30, concepte: 'Buggy' }])).toBe(140);
    expect(preuReferencia(c, [{ importEur: 30, concepte: 'Buggy', tipus: 'altres' }, { importEur: 99, concepte: 'Oferta', tipus: 'greenfee' }])).toBe(99);
    expect(preuReferencia(c, [{ importEur: 120, concepte: 'Green fee 18 forats' }])).toBe(120);
  });
  it('un green marcat val per a les dues voltes, però el tee no', () => {
    const r = { ...ronda().copia.recorregut, dobleVolta: true };
    const n = aplicaCorreccions(r, [{ clau: 'rec:3', recorregutId: 'rec', numero: 3, posicions: { centre: { lat: 41, lng: 2 }, tee: { lat: 41.1, lng: 2 } }, quan: '' }]);
    expect(n.forats[2]!.posicions!.tee).not.toBeNull();
    expect(n.forats[11]!.posicions!.centre).toEqual({ lat: 41, lng: 2 });
    expect(n.forats[11]!.posicions!.tee).toBeNull();
    expect(aplicaCorreccions({ ...r, dobleVolta: false }, [{ clau: 'rec:3', recorregutId: 'rec', numero: 3, posicions: { centre: { lat: 41, lng: 2 } }, quan: '' }]).forats[11]!.posicions).toBeNull();
  });
  it('9 forats a dues voltes: 18 hàndicaps sense repetir i sense valoració inventada', () => {
    const r9 = { ...ronda().copia.recorregut, forats: ronda().copia.recorregut.forats.slice(0, 9), tees: [{ ...ronda().copia.tee, par: 36 }] };
    const d = doblaRecorregut(r9);
    expect(d.forats.map((f) => f.numero)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(new Set(d.forats.map((f) => f.handicap)).size).toBe(18);
    expect(d.forats[0]!.handicap).toBe(1); expect(d.forats[9]!.handicap).toBe(2);
    expect(d.tees[0]).toMatchObject({ par: 72, courseRating: null, slope: null });
  });
  it('hàndicaps de forat: tots o cap', () => {
    expect(errorHandicaps([null, null])).toBeNull();
    expect(errorHandicaps([2, 1])).toBeNull();
    for (const h of [[1, null], [1, 1], [0, 1], [1, 3]]) expect(errorHandicaps(h)).toMatch(/de l'1 al 2/);
  });
  it('evolució: ordre cronològic, 9 forats portats a 18 i màxim de rondes', () => {
    const a = { ...jugaTot(ronda(), 1), id: 'a', data: '2026-02-01T10:00:00Z' };
    const b = { ...jugaTot({ ...ronda(), foratsJugats: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, 1), id: 'b', data: '2026-01-01T10:00:00Z' };
    const curta = { ...jugaTot({ ...ronda(), foratsJugats: [1, 2, 3] }, 1), id: 'c' };
    expect(evolucio([a, b, curta]).map((p) => [p.id, p.valor, p.forats])).toEqual([['b', 18, 9], ['a', 18, 18]]);
    expect(evolucio([a, b], 1).map((p) => p.id)).toEqual(['a']);
  });
  it('una còpia de la versió anterior, sense targetes pròpies, continua servint', async () => {
    await esborraTot(); await inicialitza();
    await bd.targetes.put({ campId: 'x', pars: Array(9).fill(3), hcps: Array(9).fill(null), quan: '2026-12-22' });
    const c: any = await exporta();
    expect(validaCopia(JSON.stringify(c)).dades.targetes).toHaveLength(1);
    delete c.dades.targetes;
    await importa(validaCopia(JSON.stringify(c)));
    expect(await bd.targetes.count()).toBe(0);
    expect(() => validaCopia(JSON.stringify({ ...c, dades: { ...c.dades, targetes: [{ campId: 'x', pars: [3], hcps: [] }] } }))).toThrow(/targeta pròpia/);
  });
  it('una correcció d\'una ronda acabada també es recupera, i la d\'una ronda en curs no la reobre', async () => {
    await esborraTot(); await inicialitza();
    await bd.rondes.add(ronda({ id: 'f', estat: 'acabada' }));
    localStorage.setItem('ronda-pendent', JSON.stringify({ ...ronda({ id: 'f', estat: 'acabada' }), notes: 'corregida' }));
    await inicialitza();
    expect((await bd.rondes.get('f'))!.notes).toBe('corregida');
    localStorage.setItem('ronda-pendent', JSON.stringify(ronda({ id: 'f', estat: 'en_curs' })));
    await esborraTot();
    expect(localStorage.getItem('ronda-pendent')).toBeNull();
  });
});

it('una base de dades de la versió 1.0 s\'obre amb la nova sense perdre res', async () => {
  const nom = 'vella';
  const v = new Dexie(nom);
  v.version(1).stores({ perfil: 'id', pals: 'id, ordre', material: 'id, categoria', rondes: 'id, data, estat, campId', campsManuals: 'id', preferits: 'campId', posicions: 'clau, recorregutId', preus: 'id, campId' });
  v.version(2).stores({ meteo: 'clau' });
  await v.table('rondes').add(ronda({ id: 'antiga' }));
  v.close();
  const n = new Bd(nom);
  expect(await n.rondes.get('antiga')).toEqual(ronda({ id: 'antiga' }));
  expect(await n.targetes.count()).toBe(0);
  n.close();
});
