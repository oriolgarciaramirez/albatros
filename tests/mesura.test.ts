import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { posicioNova } from '../src/lib/ganxos';
import { desaMesura, llegeixMesura, mesuraSenseCops, type Mesura } from '../src/lib/mesura';
import type { Cop } from '../src/tipus';

const cop = (id: string, a: number, b: number, forat = 1): Cop => ({ id, numeroForat: forat, palId: null, inici: { lat: a, lng: 1 }, final: { lat: b, lng: 1 }, metres: 100, precisio: 6, quan: '' });
const m = (lat: number, forat = 1): Mesura => ({ rondaId: 'r', forat, punt: { lat, lng: 1 }, precisio: 5 });
const magatzem = () => { const d = new Map<string, string>(); return { d, getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v), removeItem: (k: string) => void d.delete(k) }; };

describe('punt de sortida en esborrar cops', () => {
  const l = [cop('a', 41, 41.001), cop('b', 41.001, 41.002), cop('c', 41.002, 41.003)];
  it('l\'últim cop esborrat torna la sortida on s\'havia picat', () => expect(mesuraSenseCops(m(41.003), l, l.slice(0, 2))!.punt.lat).toBe(41.002));
  it('si se n\'esborren uns quants, tira enrere fins a l\'últim que queda', () => expect(mesuraSenseCops(m(41.003), l, l.slice(0, 1))!.punt.lat).toBe(41.001));
  it('un cop del mig no toca la sortida', () => expect(mesuraSenseCops(m(41.003), l, [l[0]!, l[2]!])!.punt.lat).toBe(41.003));
  it('un cop d\'un altre forat tampoc', () => expect(mesuraSenseCops(m(41.003, 2), l, l.slice(0, 2))!.punt.lat).toBe(41.003));
  it('sense sortida marcada no se n\'inventa cap', () => expect(mesuraSenseCops(null, l, [])).toBeNull());
});

describe('punt de sortida per usuari', () => {
  it('dos usuaris no es trepitgen', () => {
    const s = magatzem(); desaMesura(m(1), 'mesura@anna', s); desaMesura(m(2), 'mesura@pau', s);
    expect(llegeixMesura('r', 'mesura@anna', s)!.punt.lat).toBe(1); desaMesura(null, 'mesura@anna', s);
    expect(llegeixMesura('r', 'mesura@pau', s)!.punt.lat).toBe(2);
  });
  it('trasllada la d\'abans només si és de la mateixa ronda', () => {
    const s = magatzem(); s.setItem('mesura', JSON.stringify(m(3)));
    expect(llegeixMesura('altra', 'mesura@anna', s)).toBeNull(); expect(s.d.has('mesura')).toBe(true);
    expect(llegeixMesura('r', 'mesura@anna', s)!.punt.lat).toBe(3); expect([...s.d.keys()]).toEqual(['mesura@anna']);
  });
  it('una dada malmesa no trenca res', () => { const s = magatzem(); s.setItem('mesura', '{"rondaId":"r"'); expect(llegeixMesura('r', 'mesura', s)).toBeNull(); s.setItem('mesura', '{"rondaId":"r","forat":1}'); expect(llegeixMesura('r', 'mesura', s)).toBeNull(); });
});

describe('posició nova', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const gps = () => {
    vi.useFakeTimers(); let ok!: PositionCallback, no!: PositionErrorCallback; const clearWatch = vi.fn(), opcions: PositionOptions[] = [];
    vi.stubGlobal('navigator', { geolocation: { watchPosition: (a: PositionCallback, b: PositionErrorCallback, o: PositionOptions) => { ok = a; no = b; opcions.push(o); return 7; }, clearWatch } });
    return { clearWatch, opcions, dona: (accuracy: number, fa = 0, latitude = 41) => ok({ coords: { latitude, longitude: 1, accuracy }, timestamp: Date.now() - fa } as GeolocationPosition), falla: (code: number) => no({ code } as GeolocationPositionError) };
  };
  it('no accepta res de la memòria i acaba amb la primera de prou precisa', async () => {
    const g = gps(), p = posicioNova(); g.dona(4, 60_000, 40); g.dona(30); g.dona(9, 0, 42);
    await expect(p).resolves.toMatchObject({ lat: 42, precisio: 9 }); expect(g.opcions[0]).toMatchObject({ maximumAge: 0, enableHighAccuracy: true }); expect(g.clearWatch).toHaveBeenCalledWith(7);
  });
  it('si s\'acaba el temps, dona la millor de les noves', async () => { const g = gps(), p = posicioNova(); g.dona(60); g.dona(28); g.dona(45); vi.advanceTimersByTime(8000); await expect(p).resolves.toMatchObject({ precisio: 28 }); });
  it('sense permís falla de seguida; sense senyal, en acabar el temps', async () => {
    const a = gps(), p = posicioNova(); a.falla(1); await expect(p).rejects.toThrow('denegat');
    const b = gps(), q = posicioNova(); b.falla(2); vi.advanceTimersByTime(8000); await expect(q).rejects.toThrow('no_disponible');
    gps(); const s = posicioNova(); vi.advanceTimersByTime(8000); await expect(s).rejects.toThrow('temps');
  });
});

it('navigator.vibrate només es toca des de resposta.ts', () => {
  const mira = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? mira(`${d}/${x.name}`) : /navigator\.vibrate/.test(readFileSync(`${d}/${x.name}`, 'utf8')) ? [`${d}/${x.name}`] : []));
  expect(mira('src')).toEqual(['src/lib/resposta.ts']);
});
