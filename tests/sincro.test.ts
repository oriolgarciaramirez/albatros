import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Bd, sembra } from '../src/lib/bd';
import { ambResultat } from '../src/lib/ronda';
import { barreja, clauDe, passaDades, pendents, sincronitza, teDades, uneix, type Registre, type Remot } from '../src/lib/sincro';
import { ronda } from './ajuda';

/** Un núvol de mentida amb les mateixes regles de versió que el de debò. */
class Nuvol implements Remot {
  docs = new Map<string, Registre & { m: number }>(); hora = 0; abansDePujar: (() => void) | null = null; caigut = false;
  async baixa(cursor: string | null) {
    if (this.caigut) throw new Error('sense xarxa');
    const c = Number(cursor ?? 0), rs = [...this.docs.values()].filter((d) => d.m > c).sort((a, b) => a.m - b.m).slice(0, 5);
    return { registres: rs.map(({ m: _m, ...r }) => r), cursor: rs.length ? String(rs.at(-1)!.m) : cursor };
  }
  async puja(rs: Registre[]) {
    if (this.caigut) throw new Error('sense xarxa');
    const f = this.abansDePujar; this.abansDePujar = null; f?.();
    const no: string[] = [];
    for (const r of rs) { const k = clauDe(r); if ((this.docs.get(k)?.v ?? 0) !== r.v - 1) no.push(k); else this.docs.set(k, { ...r, m: ++this.hora }); }
    return no;
  }
}
let n = 0, nuvol: Nuvol, a: Bd, b: Bd;
beforeEach(() => { nuvol = new Nuvol(); a = new Bd('a' + ++n); b = new Bd('b' + n); });
const enCurs = () => ronda({ id: 'r', estat: 'en_curs' });

describe('sincronització', () => {
  it('el que s\'apunta en un telèfon arriba a l\'altre, i els esborrats també', async () => {
    await sembra(a); await a.rondes.add(enCurs()); await a.preferits.add({ campId: 'terramar' });
    await sincronitza(a, nuvol); await sincronitza(b, nuvol);
    expect(await b.rondes.get('r')).toEqual(enCurs());
    expect(await b.pals.count()).toBe(14);
    await b.preferits.delete('terramar'); await sincronitza(b, nuvol); await sincronitza(a, nuvol);
    expect(await a.preferits.count()).toBe(0);
    expect(await pendents(a)).toEqual([]); expect(await pendents(b)).toEqual([]);
  });
  it('sense canvis no puja res', async () => {
    await sembra(a); await sincronitza(a, nuvol);
    expect((await sincronitza(a, nuvol)).pujats).toBe(0);
    expect((await sincronitza(a, nuvol, { complet: true })).pujats).toBe(0);
  });
  it('dos telèfons apunten forats diferents de la mateixa ronda sense connexió: no es perd cap', async () => {
    await a.rondes.add(enCurs()); await sincronitza(a, nuvol); await sincronitza(b, nuvol);
    await a.rondes.put(ambResultat(enCurs(), 'jo', 1, { cops: 4 }));
    await b.rondes.put({ ...ambResultat(enCurs(), 'jo', 2, { cops: 5 }), notes: 'vent' });
    await sincronitza(a, nuvol); await sincronitza(b, nuvol); await sincronitza(a, nuvol);
    const [x, y] = [await a.rondes.get('r'), await b.rondes.get('r')];
    expect(x).toEqual(y);
    expect(x!.resultatsPerForat.map((q) => [q.numero, q.cops]).sort()).toEqual([[1, 4], [2, 5]]);
    expect(x!.notes).toBe('vent');
  });
  it('si un altre telèfon escriu just abans de pujar, es barreja i es torna a provar', async () => {
    await a.rondes.add(enCurs()); await sincronitza(a, nuvol);
    await a.rondes.put(ambResultat(enCurs(), 'jo', 1, { cops: 4 }));
    nuvol.abansDePujar = () => { const k = 'rondes__r', d = nuvol.docs.get(k)!; nuvol.docs.set(k, { ...d, v: d.v + 1, d: JSON.stringify(ambResultat(enCurs(), 'jo', 9, { cops: 3 })), m: ++nuvol.hora }); };
    await sincronitza(a, nuvol);
    expect((await a.rondes.get('r'))!.resultatsPerForat).toHaveLength(2);
    expect(JSON.parse(nuvol.docs.get('rondes__r')!.d).resultatsPerForat).toHaveLength(2);
  });
  it('un registre esborrat aquí però canviat a l\'altre telèfon no es perd', async () => {
    await a.rondes.add(enCurs()); await sincronitza(a, nuvol); await sincronitza(b, nuvol);
    await a.rondes.delete('r'); await b.rondes.put({ ...enCurs(), notes: 'important' });
    await sincronitza(b, nuvol); await sincronitza(a, nuvol); await sincronitza(b, nuvol);
    expect((await a.rondes.get('r'))?.notes).toBe('important');
    expect((await b.rondes.get('r'))?.notes).toBe('important');
  });
  it('sense xarxa falla sense tocar res, i després es posa al dia', async () => {
    await a.rondes.add(enCurs()); nuvol.caigut = true;
    await expect(sincronitza(a, nuvol)).rejects.toThrow();
    expect(await a.rondes.count()).toBe(1); expect(await pendents(a)).toHaveLength(1);
    nuvol.caigut = false; await sincronitza(a, nuvol);
    expect(await pendents(a)).toEqual([]);
  });
  it('un telèfon nou no trepitja el perfil del compte', async () => {
    await sembra(a); await a.perfil.update('jo', { nom: 'Riu', hi: 12.3, configurat: true }); await sincronitza(a, nuvol);
    await sembra(b); await sincronitza(b, nuvol); await sincronitza(a, nuvol);
    expect(await b.perfil.get('jo')).toMatchObject({ nom: 'Riu', hi: 12.3, configurat: true });
    expect(await a.perfil.get('jo')).toMatchObject({ nom: 'Riu', hi: 12.3 });
    expect(await b.pals.count()).toBe(14);
  });
});

describe('barreja', () => {
  it('cada camp guanya qui l\'ha canviat', () => {
    expect(barreja({ x: 1, y: 1, z: 1 }, { x: 2, y: 1, z: 1 }, { x: 1, y: 3 })).toEqual({ x: 2, y: 3 });
    expect(barreja({ x: 1 }, { x: 2 }, { x: 3 })).toEqual({ x: 2 });
    expect(barreja({ l: [{ id: 'a' }, { id: 'b' }] }, { l: [{ id: 'a' }] }, { l: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] })).toEqual({ l: [{ id: 'a' }, { id: 'c' }] });
  });
  it('sense versió comuna es conserva tot', () => {
    expect(uneix({ a: 1, l: [{ id: 'x', v: 1 }] }, { a: 2, b: 3, l: [{ id: 'x', v: 2 }, { id: 'y' }] })).toEqual({ a: 1, b: 3, l: [{ id: 'x', v: 1 }, { id: 'y' }] });
  });
});

describe('del convidat al compte', () => {
  it('compte nou: hi passa tot', async () => {
    await sembra(a); await a.perfil.update('jo', { nom: 'Riu', configurat: true }); await a.rondes.add(enCurs());
    expect(await teDades(a)).toBe(true);
    await passaDades(a, b);
    expect((await b.perfil.get('jo'))!.nom).toBe('Riu'); expect(await b.pals.count()).toBe(14); expect(await b.rondes.count()).toBe(1);
  });
  it('compte amb dades: no duplica pals, els cops continuen al seu pal i no canvia el perfil', async () => {
    await sembra(b); await b.perfil.update('jo', { nom: 'Compte', configurat: true });
    await a.perfil.add({ ...(await b.perfil.get('jo'))!, nom: 'Convidat' });
    await a.pals.add({ ...(await b.pals.get('inicial-6'))!, id: 'vell' });
    await a.rondes.add({ ...enCurs(), cops: [{ id: 'c', numeroForat: 1, palId: 'vell', inici: { lat: 1, lng: 1 }, final: { lat: 1, lng: 1 }, metres: 130, precisio: 4, quan: '' }] });
    await passaDades(a, b);
    expect(await b.pals.count()).toBe(14); expect((await b.rondes.get('r'))!.cops[0]!.palId).toBe('inicial-6'); expect((await b.perfil.get('jo'))!.nom).toBe('Compte');
  });
  it('un convidat que no ha fet res no té res a passar', async () => { await sembra(a); expect(await teDades(a)).toBe(false); });
});
