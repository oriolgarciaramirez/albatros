import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { simulaXarxa } from './ajuda';

test.use({ viewport: { width: 1360, height: 860 }, isMobile: false, hasTouch: false });
const obre = async (page: Page, id: string) => { await simulaXarxa(page); await page.goto(`./marcador.html#${id}`); await expect(page.locator('.mc-mapa[data-llest="si"]')).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(300); };
const clic = async (page: Page, x: number, y: number) => { const b = (await page.locator('.mc-mapa').boundingBox())!; await page.mouse.click(b.x + b.width / 2 + x, b.y + b.height / 2 + y); };

test('marcador: marca, mou, desfà, reprèn i exporta un camp en el format de l\'app', async ({ page }) => {
  test.setTimeout(90_000); await obre(page, 'aravell'); const forat = (n: number) => page.locator('.mc-forats button').nth(n - 1), mode = page.locator('.mc-mode');
  await expect(mode).toContainText('Forat 1. Prem al mapa per marcar: Tee'); await clic(page, 0, 0); await expect(mode).toContainText('Centre del green'); await expect(forat(1)).toHaveClass('a_mitges'); await clic(page, 0, -230); await expect(forat(1)).toHaveClass('complet'); await expect(mode).toContainText('Forat 2. Prem al mapa per marcar: Tee');
  // Desfer torna el forat i el punt que s'estava marcant
  await page.keyboard.press('Control+z'); await expect(forat(1)).toHaveClass('a_mitges'); await expect(mode).toContainText('Forat 1. Prem al mapa per marcar: Centre del green'); await clic(page, 0, -230);
  // Arrossegar canvia les coordenades
  await forat(1).click(); await page.waitForTimeout(600); const coord = page.locator('.mc-punt').first().locator('small'), abans = await coord.innerText(), b = (await page.locator('.mc-marca.tee:not(.altre)').boundingBox())!; await page.mouse.move(b.x + 12, b.y + 12); await page.mouse.down(); await page.mouse.move(b.x + 52, b.y + 32, { steps: 6 }); await page.mouse.up(); await expect(coord).not.toHaveText(abans); const tee = await coord.innerText();
  // Es reprèn igual en tornar a obrir
  await page.reload(); await expect(page.locator('.mc-mapa[data-llest="si"]')).toBeVisible({ timeout: 30_000 }); await expect(forat(1)).toHaveClass('complet'); await forat(1).click(); await expect(coord).toHaveText(tee); await expect(page.getByText("Progrés recuperat d'aquest navegador")).toBeVisible();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporta aravell.json' }).click()]); expect(d.suggestedFilename()).toBe('aravell.json');
  const nou = JSON.parse(readFileSync((await d.path())!, 'utf8')), vell = JSON.parse(readFileSync('dades/camps/aravell.json', 'utf8')), p = nou.recorreguts[0].forats[0].posicions; expect(`${p.tee.lat.toFixed(6)}, ${p.tee.lng.toFixed(6)}`).toBe(tee); expect(p.centre.lat).toBeGreaterThan(p.tee.lat); expect(nou.recorreguts[0].tees).toEqual(vell.recorreguts[0].tees); expect(nou.preus).toEqual(vell.preus);
  // Esborrar
  await page.locator('.mc-punt').first().getByRole('button', { name: 'Esborra Tee' }).click(); await expect(forat(1)).toHaveClass('a_mitges');
});
test('marcador: cerca, avisa dels punts dolents i no els exporta', async ({ page }) => {
  await obre(page, 'terramar'); await expect(page.getByText('Tots els forats tenen tee i green.')).toBeVisible(); await page.getByRole('checkbox').uncheck(); await page.getByLabel('Cerca un camp').fill('golf taradell'); await expect(page.locator('.mc-llista li')).toHaveCount(1); await page.locator('.mc-llista button').click(); await expect(page.locator('.mc-forats button')).toHaveCount(9);
  await page.waitForTimeout(400); await clic(page, 0, 0); await expect.poll(async () => { await page.getByRole('button', { name: 'Redueix' }).click(); await page.waitForTimeout(350); return Number((await page.locator('.mc-coord').innerText()).match(/zoom ([\d,.]+)/)![1]!.replace(',', '.')); }, { timeout: 30_000, intervals: [50] }).toBeLessThan(11.5); await clic(page, 260, 0); await expect(page.locator('.mc-problemes .greu').first()).toContainText('del camp'); await page.getByRole('button', { name: 'Exporta taradell.json' }).click(); await expect(page.getByText(/Corregeix el que surt en vermell/)).toBeVisible();
});
