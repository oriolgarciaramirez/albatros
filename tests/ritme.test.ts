import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creaBucle } from '../src/lib/ritme';

let cua: ((t: number) => void)[] = [], ara = 0;
beforeEach(() => { vi.useFakeTimers(); cua = []; ara = 0; vi.stubGlobal('window', globalThis); vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => cua.push(f)); vi.stubGlobal('cancelAnimationFrame', () => {}); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const passa = (dt: number) => { ara += dt; const l = cua; cua = []; l.forEach((f) => f(ara)); };
const crea = (viu: () => boolean) => { const q = { n: 0, d: [] as number[] }, b = creaBucle({ pas: viu, dibuixa: () => { q.n++; }, mida: (x) => { q.d.push(x); }, maxim: 2 }); return { q, b }; };
describe('bucle del 3D', () => {
  it('molts avisos alhora fan un sol dibuix, i quiet no en fa cap més', () => { const { q, b } = crea(() => false); for (let i = 0; i < 20; i++) b.desperta(); passa(16); passa(16); expect(q.n).toBe(1); });
  it('si va sobrat no toca la resolució', () => { const { q, b } = crea(() => true); b.desperta(); for (let i = 0; i < 200; i++) passa(16); expect(b.nivell()).toBe(0); expect(q.d).toEqual([]); });
  it('si va just, la baixa mentre es mou i la torna a posar sencera en aturar-se', () => { let viu = true; const { q, b } = crea(() => viu); b.desperta(); for (let i = 0; i < 80; i++) passa(45); expect(b.nivell()).toBeGreaterThan(0); expect(q.d.at(-1)).toBeLessThan(2); viu = false; passa(45); const n = q.n; vi.advanceTimersByTime(300); expect(q.d.at(-1)).toBe(2); expect(q.n).toBe(n + 1); });
  it('el moviment rep el temps real, sense salts després d\'una pausa llarga', () => { const l: number[] = [], b = creaBucle({ pas: (dt) => { l.push(dt); return true; }, dibuixa: () => {}, mida: () => {}, maxim: 2 }); b.desperta(); passa(16); passa(20); passa(900); expect(l[1]).toBeCloseTo(0.02); expect(l[2]).toBe(0.1); });
  it('aturat o fora de la pantalla no dibuixa res', () => { const { q, b } = crea(() => true); b.desperta(); passa(16); b.veu(false); passa(16); passa(16); expect(q.n).toBe(1); b.veu(true); passa(16); expect(q.n).toBe(2); b.atura(); passa(16); expect(q.n).toBe(2); });
});
