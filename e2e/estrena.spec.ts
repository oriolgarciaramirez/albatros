import { expect, test, type Page } from '@playwright/test';
import { configura, salta, sensePerdua, simulaXarxa } from './ajuda';

test.beforeEach(async ({ page }) => { await simulaXarxa(page); });
const dialeg = (page: Page) => page.getByRole('dialog', { name: "Presentació de Riu's Golf" });
/** Com si s'hagués obert des de la icona de la pantalla d'inici */
const instalada = (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));

test('estrena al navegador: presentació per a en Riu i instal·lació guiada', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(dialeg(page).getByRole('heading', { name: 'Hola, Riu.' })).toBeAttached();
  // L'escena avança de debò i acaba deixant el botó
  const cv = dialeg(page).locator('canvas'), t = () => cv.getAttribute('data-t').then(Number);
  await expect.poll(t, { timeout: 20_000 }).toBeGreaterThan(1);
  await dialeg(page).click({ position: { x: 40, y: 200 } }); // un toc va al final
  await expect(dialeg(page)).toHaveClass(/llest/);
  await page.getByRole('button', { name: "Instal·la'l al telèfon" }).click();
  await expect(dialeg(page)).toHaveCount(0);
  await expect(page.locator('.passos li')).toHaveCount(3);
  await page.locator('.passos li').nth(2).click();
  await expect(page.locator('.maqueta')).toHaveClass(/p2/);
  expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
  // Un canvi d'idioma no torna a engegar la presentació
  await page.getByRole('radio', { name: 'Castellano' }).click();
  await expect(page.getByRole('heading', { name: /Pon Riu/ })).toBeVisible(); await expect(page.locator('.obertura')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('estrena des de la icona: arribada, dades i comiat amb el seu nom', async ({ page }) => {
  await instalada(page); await page.goto('./');
  await expect(dialeg(page).getByRole('heading', { name: 'Ja ets a dins, Riu.' })).toBeAttached();
  await page.getByRole('button', { name: 'Prepara la targeta' }).click({ timeout: 30_000 });
  // A la versió amb comptes hi ha un pas més
  const sense = page.getByRole('button', { name: 'Continua sense compte' }); await expect(sense.or(page.getByLabel('Nom'))).toBeVisible(); if (await sense.isVisible()) await sense.click();
  await page.getByLabel('Nom').fill('Albert');
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  await expect(dialeg(page).getByRole('heading', { name: 'Tot a punt, Albert.' })).toBeAttached();
  await expect(page.locator('.obertura')).toHaveCount(0, { timeout: 30_000 }); // s'aparta sol
  await expect(page.getByRole('heading', { name: 'Hola, Albert' })).toBeVisible();
  // La segona vegada ja no surt res, i es pot tornar a veure des de l'ajuda
  await page.reload(); await expect(page.getByRole('heading', { name: 'Hola, Albert' })).toBeVisible(); await expect(page.locator('.obertura')).toHaveCount(0);
  await page.goto('./#/ajustos/ajuda'); await page.getByRole('button', { name: 'Torna a veure la presentació' }).click(); await expect(dialeg(page)).toBeVisible(); await salta(page);
});

test('amb menys moviment, la presentació surt quieta i amb el botó a punt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('./');
  await expect(dialeg(page)).toHaveClass(/llest/); await page.getByRole('button', { name: "Instal·la'l al telèfon" }).click(); await expect(page.locator('.maqueta')).toHaveClass(/p0/);
});

test("des de dins d'Instagram, demana obrir-ho al navegador", async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0', viewport: { width: 390, height: 844 }, locale: 'ca-ES' }), page = await c.newPage();
  await page.addInitScript(() => { localStorage.setItem('idioma', 'ca'); localStorage.setItem('idioma-triat', '1'); }); await simulaXarxa(page); await page.goto('./'); await salta(page);
  await expect(page.getByRole('button', { name: "Copia l'enllaç" })).toBeVisible(); await expect(page.locator('.maqueta')).toHaveCount(0); await c.close();
});

test('a Android hi ha el botó que instal·la', async ({ page }) => {
  await page.goto('./'); await salta(page);
  await page.evaluate(() => { const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { (window as unknown as { demanat: boolean }).demanat = true; }, userChoice: Promise.resolve({ outcome: 'accepted' as const }) }); dispatchEvent(e); });
  await page.getByRole('button', { name: "Instal·la Riu's Golf" }).click();
  await expect(page.locator('.instal-feta')).toContainText('Instal·lada');
  expect(await page.evaluate(() => (window as unknown as { demanat?: boolean }).demanat)).toBe(true);
});

test('configurar al navegador també acaba amb el comiat', async ({ page }) => { await configura(page); await expect(page.locator('.obertura')).toHaveCount(0); });
