import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { configura, dits, simulaXarxa } from './ajuda';

type P = [number, number];
const toc = async (c: CDPSession, p: P) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1], id: 0 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
type Vista = { zoom: number; pitch: number; bearing: number; lng: number; lat: number };
const vista = (page: Page) => page.evaluate(() => { const m = (window as unknown as { mapaProva: { getZoom(): number; getPitch(): number; getBearing(): number; getCenter(): { lng: number; lat: number } } }).mapaProva; return { zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing(), lng: m.getCenter().lng, lat: m.getCenter().lat } as Vista; });
const quieta = async (page: Page) => { let a = await vista(page); for (let i = 0; i < 40; i++) { await page.waitForTimeout(120); const b = await vista(page); if (JSON.stringify(a) === JSON.stringify(b)) return b; a = b; } return a; };

test('mapa: un dit arrossega, dos apropen, giren i inclinen, i dos tocs apropen', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium'); test.setTimeout(120_000); await simulaXarxa(page); await configura(page); await page.goto('./#/camps'); await page.getByRole('radio', { name: 'Mapa' }).tap();
  await expect(page.getByRole('button', { name: 'Terreny en 3D' })).toBeVisible({ timeout: 40_000 });
  test.skip(!(await page.evaluate(() => 'mapaProva' in window)), 'El mapa només es pot llegir a la versió de proves');
  const c = await page.context().newCDPSession(page), b = (await page.locator('.mapa').first().boundingBox())!, x = b.x + b.width / 2, y = b.y + Math.min(b.height, 620) * 0.42; const v0 = await quieta(page);
  await dits(c, (u) => [[x + 70 * u, y + 40 * u]]); const v1 = await quieta(page); expect(v1.lng).toBeLessThan(v0.lng); expect(v1.lat).toBeGreaterThan(v0.lat); expect(v1.zoom).toBeCloseTo(v0.zoom, 3); expect([v1.pitch, v1.bearing]).toEqual([v0.pitch, v0.bearing]);
  await dits(c, (u) => [[x - 40 - 50 * u, y], [x + 40 + 50 * u, y]]); const v2 = await quieta(page); expect(v2.zoom).toBeGreaterThan(v1.zoom + 0.6); expect(Math.abs(v2.bearing)).toBeLessThan(0.5); expect(v2.pitch).toBe(0);
  await dits(c, (u) => { const a = u * 1.1; return [[x - 80 * Math.cos(a), y - 80 * Math.sin(a)], [x + 80 * Math.cos(a), y + 80 * Math.sin(a)]]; }, 24); const v3 = await quieta(page); expect(Math.abs(v3.bearing)).toBeGreaterThan(20);
  const nord = page.getByRole('button', { name: 'Orienta al nord' }); await expect(nord).toBeVisible(); await nord.tap(); const v4 = await quieta(page); expect(Math.abs(v4.bearing)).toBeLessThan(0.5); await expect(nord).toHaveCount(0);
  await dits(c, (u) => [[x - 45, y + 60 - 130 * u], [x + 45, y + 60 - 130 * u]], 20); const v5 = await quieta(page); expect(v5.pitch).toBeGreaterThan(28); await expect(page.getByRole('button', { name: 'Terreny en 3D' })).toHaveAttribute('aria-pressed', 'true');
  // Dos tocs seguits, on no hi hagi cap camp a sota
  const lliure = await page.evaluate(([x, y]) => { for (let r = 0; r < 160; r += 12) for (let a = 0; a < 6.2; a += 0.5) { const q = [x! + Math.cos(a) * r, y! + Math.sin(a) * r] as [number, number]; if ([[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([i, j]) => document.elementFromPoint(q[0] + i!, q[1] + j!)?.classList.contains('maplibregl-canvas'))) return q; } return null; }, [x, y]); expect(lliure).not.toBeNull();
  await toc(c, lliure!); await toc(c, lliure!); const v6 = await quieta(page); expect(v6.zoom).toBeGreaterThan(v5.zoom + 0.5);
});

test('bossa 3D: gira amb un dit, llisca en deixar-la i no mou la pàgina de costat', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium'); test.setTimeout(90_000); await configura(page); await page.goto('./#/bossa'); const caixa = page.locator('.bossa-3d'); await expect(page.locator('.bossa-3d[data-llest]')).toBeVisible({ timeout: 40_000 });
  const c = await page.context().newCDPSession(page), b = (await caixa.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, mira = () => caixa.locator('canvas').screenshot(); await page.waitForTimeout(1500); const a = await mira(); await dits(c, (u) => [[x + 110 * u, y]]); await page.waitForTimeout(900); expect((await mira()).equals(a)).toBe(false); expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
});
