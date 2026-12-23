import { describe, expect, it } from 'vitest';
import type { Cop, Pal, Ronda } from '../src/tipus';
import { ambResultat } from '../src/lib/ronda';
import { records, recordsNous } from '../src/lib/records';
import { codiRepte, lamevaMarca, llegeixRepte, superat } from '../src/lib/reptes';
import { AVATAR_INICIAL } from '../src/avatar/tipus';
import { duradaActes } from '../src/lib/gravaVideo';
import { dadesFilm, pellicula } from '../src/lib/videoRonda';
import { cinema, dadesFinals } from '../src/paisatge/cinema';
import { jugaTot, ronda } from './ajuda';

const pals = [{ id: 'd', tipus: 'driver', nom: 'Driver' }, { id: 'f7', tipus: 'ferro', nom: 'Ferro 7' }] as Pal[];
const cop = (id: string, palId: string | null, metres: number, o: Partial<Cop> = {}): Cop => ({ id, numeroForat: 1, palId, inici: { lat: 41, lng: 2 }, final: { lat: 41 + metres / 111000, lng: 2 }, metres, precisio: 5, quan: '2026-10-04T08:00:00Z', ...o });
const v = (l: ReturnType<typeof records>, id: string) => l.find((x) => x.id === id);
const a = { ...jugaTot(ronda({ id: 'a', data: '2026-10-01T08:00' }), 1), cops: [cop('1', 'd', 220), cop('2', 'f7', 140)] };
const b = { ...jugaTot(ronda({ id: 'b', data: '2026-10-08T08:00' }), (i) => (i === 3 ? -1 : i < 6 ? 0 : 1)), cops: [cop('3', 'd', 231), cop('4', 'd', 300, { precisio: 40 })] };

describe('rècords', () => {
  it('troba les millors marques i d\'on surten', () => {
    const l = records([b, a], pals);
    expect(v(l, 'drive')).toMatchObject({ n: 231, rondaId: 'b' }); // el de 300 m té un GPS dolent
    expect(v(l, 'llarg')).toBeUndefined();
    expect(v(l, 'forat')).toMatchObject({ numero: 4, par: 5, cops: 4, rondaId: 'b' });
    expect(v(l, 'ratxa')!.n).toBe(6); expect(v(l, 'birdies')!.n).toBe(1); expect(v(l, 'ronda18')!.rondaId).toBe('b'); expect(v(l, 'putts')).toBeUndefined();
  });
  it('un forat en un passa davant d\'un eagle', () => { const r = ambResultat(ambResultat(ronda({ id: 'x' }), 'jo', 4, { cops: 3 }), 'jo', 3, { cops: 1 }); expect(v(records([r], pals), 'forat')).toMatchObject({ numero: 3, cops: 1 }); });
  it('la primera ronda no fa rècords, i un empat tampoc', () => { expect(recordsNous(a, [a, b], pals)).toEqual([]); expect(recordsNous(b, [a, b], pals).map((x) => x.id)).toEqual(expect.arrayContaining(['drive', 'forat', 'ronda18'])); expect(recordsNous({ ...a, id: 'c', data: '2026-10-05T08:00' }, [a, { ...a, id: 'c', data: '2026-10-05T08:00' }], pals)).toEqual([]); });
  it('una ronda incompleta no és la millor ronda', () => { expect(v(records([ambResultat(ronda({ id: 'x' }), 'jo', 1, { cops: 2 })], pals), 'ronda18')).toBeUndefined(); });
  it('golf i pitch and putt van separats', () => { const pp = { ...jugaTot(ronda({ id: 'pp' }), 0) }; pp.copia = { ...pp.copia, tipus: 'pitch_and_putt' }; expect(v(records([a, pp], pals, 'golf'), 'ronda18')!.rondaId).toBe('a'); });
});
describe('reptes', () => {
  it('anada i tornada, amb accents i dins d\'un missatge', () => { const d = { tipus: 'joc' as const, joc: 'escala', de: 'Núria 🏌', marca: 24 }, c = codiRepte(d); expect(c).toMatch(/^[\w-]+$/); expect(llegeixRepte(`Núria et repta! https://x.test/albatros/#/repte?d=${c} va`)).toEqual(d); expect(llegeixRepte(c)).toEqual(d); });
  it('rebutja el que no quadra', () => { const f = (x: unknown) => btoa(JSON.stringify(x)).replace(/=+$/, ''); for (const x of [[1, 'drive', '', 'A', 9999], [1, 'joc', 'inventat', 'A', 3], [2, 'drive', '', 'A', 200], [1, 'constructor', '', 'A', 200], [1, 'drive', '', {}, 200], { a: 1 }]) expect(llegeixRepte(`?d=${f(x)}`)).toBeNull(); expect(llegeixRepte('hola')).toBeNull(); expect(llegeixRepte('')).toBeNull(); });
  it('només compta el que es fa després d\'acceptar', () => { const d = { tipus: 'drive' as const }; expect(lamevaMarca(d, [a, b], pals, [])).toBe(231); expect(lamevaMarca(d, [a, b], pals, [], '2026-10-09')).toBeNull(); expect(lamevaMarca({ tipus: 'joc', joc: 'par18' }, [], [], [{ id: '1', joc: 'par18', quan: '2026-10-02', punts: 21 }, { id: '2', joc: 'par18', quan: '2026-10-03', punts: 19 }])).toBe(19); });
  it('en putts i Par 18 guanya el més baix', () => { expect(superat({ tipus: 'putts', de: '', marca: 32 }, 31)).toBe(true); expect(superat({ tipus: 'joc', joc: 'par18', de: '', marca: 20 }, 21)).toBe(false); expect(superat({ tipus: 'drive', de: '', marca: 220 }, 220)).toBe(false); });
});
describe('vídeo de la ronda', () => {
  const ctx = () => { const l: string[] = []; return { l, x: new Proxy({} as CanvasRenderingContext2D, { get: (_, k) => (k === 'fillText' ? (s: string) => { l.push(s); } : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) }; };
  it('sense posicions surt la targeta i es pinta a qualsevol instant', () => { const p = pellicula(b as Ronda, pals, [], [], 'm'); expect(p.ambMapa).toBe(false); expect(p.durada).toBeLessThanOrEqual(15); const { l, x } = ctx(); for (let t = 0; t <= p.durada + 1; t += 0.1) p.dibuixa(x, t); expect(l).toContain('Prova'); expect(l).toContain('231\u00a0m'); expect(l.join(' ')).not.toMatch(/NaN|undefined|null/); });
  it('amb posicions pinta el mapa i els millors moments', () => { const r = structuredClone(b) as Ronda; r.copia.recorregut.forats.forEach((f, i) => { f.posicions = { tee: { lat: 41 + i * 0.002, lng: 2 }, centre: { lat: 41.0015 + i * 0.002, lng: 2.001 }, entrada: null, fons: null, obstacles: [] }; }); const p = pellicula(r, pals, [], [], 'm'); expect(p.ambMapa).toBe(true); expect(p.moments).toBe(2); expect(p.durada).toBeLessThanOrEqual(15); const { l, x } = ctx(); for (let t = 0; t <= p.durada; t += 0.1) p.dibuixa(x, t); expect(l).toContain('Birdie'); });
  it('la pel·lícula en 3D no passa de quinze segons, amb forats situats o sense, i només ensenya xifres que se saben', () => {
    const r = structuredClone(b) as Ronda, op = { avatar: AVATAR_INICIAL, pals, bossa: { c1: '#000', c2: '#fff' }, esquerra: false }, ex = { metres: null, minuts: null }, o = { llum: 'tarda' as const, lleuger: false }, dura = (q: Ronda) => duradaActes(cinema(q, pals, [], [], 'm', op, ex, o).actes);
    expect(cinema(r, pals, [], [], 'm', op, ex, o).amb3D).toBe(false); expect(dura(r)).toBeLessThanOrEqual(15.001); expect(dura(ronda())).toBeLessThanOrEqual(15.001);
    r.copia.recorregut.forats.forEach((f, i) => { f.posicions = { tee: { lat: 41 + i * 0.002, lng: 2 }, centre: { lat: 41.0015 + i * 0.002, lng: 2.001 }, entrada: null, fons: null, obstacles: [] }; });
    const f = cinema(r, pals, [], [], 'm', op, ex, o); expect(f.amb3D).toBe(true); expect(duradaActes(f.actes)).toBeLessThanOrEqual(15.001); expect(duradaActes(f.actes)).toBeGreaterThan(10);
    r.resultatsPerForat.forEach((q) => { q.putts = null; q.girManual = null; }); const d = dadesFinals(r, dadesFilm(r, pals, [], 'm'), ex, 'm').map(([, t]) => t); expect(d).toContain('Punts'); expect(d).not.toContain('Putts'); expect(d).not.toContain('Greens en regulació'); expect(d).not.toContain('A peu');
  });
  it('una ronda buida no peta', () => { const p = pellicula(ronda(), pals, [], [], 'm'); const { x } = ctx(); for (let t = 0; t <= p.durada; t += 0.5) p.dibuixa(x, t); });
});
