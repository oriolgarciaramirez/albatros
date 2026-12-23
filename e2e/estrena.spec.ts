import { expect, test, type Page } from '@playwright/test';
import { configura, salta, sensePerdua, simulaXarxa } from './ajuda';

test.beforeEach(async ({ page }) => { await simulaXarxa(page); });
const dialeg = (page: Page) => page.getByRole('dialog', { name: "Presentació de Riu's Golf" });
/** Com si s'hagués obert des de la icona de la pantalla d'inici */
const instalada = (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));

test("estrena al navegador: l'Albert pica la bola, hi entra una vegada i passa a instal·lar", async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(dialeg(page).getByRole('heading', { name: 'Albert, aquest cop és teu.' })).toBeVisible();
  // La bola espera al tee fins que la piquen
  const cv = dialeg(page).locator('canvas'), t = () => cv.getAttribute('data-t').then(Number);
  await expect.poll(t, { timeout: 20_000 }).toBeGreaterThan(1);
  await dialeg(page).getByRole('button', { name: 'Pica la bola' }).click();
  await expect(dialeg(page)).toHaveClass(/vol/);
  await expect(dialeg(page)).toHaveClass(/llest/, { timeout: 30_000 });
  await expect(dialeg(page).getByRole('heading', { name: 'Albert.' })).toBeVisible();
  await page.getByRole('button', { name: "Instal·la'l al telèfon" }).click();
  await expect(dialeg(page)).toHaveCount(0);
  await expect(page.locator('.passos li')).toHaveCount(3);
  await page.locator('.passos li').nth(2).click();
  await expect(page.locator('.maqueta')).toHaveClass(/p2/);
  expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
  // Un canvi d'idioma no torna a engegar la presentació
  await page.getByRole('radio', { name: 'Castellano' }).click();
  await expect(page.getByRole('heading', { name: 'Instálala, Albert' })).toBeVisible(); await expect(page.locator('.obertura')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('estrena des de la icona: la targeta, sense tornar a picar, i el comiat amb el nom escrit', async ({ page }) => {
  await instalada(page); await page.goto('./');
  await expect(dialeg(page).getByRole('heading', { name: 'Benvingut, Albert.' })).toBeVisible({ timeout: 30_000 });
  // Aquí no hi ha cap bola: el cop només es veu una vegada
  await expect(dialeg(page).getByRole('button', { name: 'Pica la bola' })).toHaveCount(0);
  await expect(dialeg(page).locator('.targeta strong')).toHaveText('Albert');
  await page.getByRole('button', { name: 'Completa la targeta' }).click({ timeout: 30_000 });
  // A la versió amb comptes hi ha un pas més
  const sense = page.getByRole('button', { name: 'Continua sense compte' }); await expect(sense.or(page.getByLabel('Nom'))).toBeVisible(); if (await sense.isVisible()) await sense.click();
  // El nom ja hi és, i la targeta s'omple mentre s'escriu
  await expect(page.getByLabel('Nom')).toHaveValue('Albert');
  await page.getByLabel('Hàndicap index').fill('18,4'); await expect(page.locator('.targeta.petita')).toContainText('18,4');
  await page.getByLabel('Nom').fill('Marc'); await expect(page.locator('.targeta.petita strong')).toHaveText('Marc');
  await page.getByLabel('Nom').fill('Albert');
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  // El text surt quan la targeta ha arribat; sense GPU els fotogrames triguen més
  await expect(dialeg(page)).toHaveClass(/llest/, { timeout: 30_000 });
  await expect(dialeg(page).getByRole('heading', { name: 'Tot a punt, Albert.' })).toBeVisible();
  await expect(dialeg(page).locator('.targeta')).toContainText('18,4');
  await dialeg(page).getByRole('button', { name: 'Som-hi' }).click({ timeout: 30_000 }); // la targeta es queda fins que es toca
  await expect(page.getByRole('heading', { name: 'Hola, Albert' })).toBeVisible();
  // La segona vegada ja no surt res, i es pot tornar a veure des de l'ajuda
  await page.reload(); await expect(page.getByRole('heading', { name: 'Hola, Albert' })).toBeVisible(); await expect(page.locator('.obertura')).toHaveCount(0);
  await page.goto('./#/ajustos/ajuda'); await page.getByRole('button', { name: 'Torna a veure la presentació' }).click(); await expect(dialeg(page)).toBeVisible(); await salta(page);
});

test('amb menys moviment, la presentació surt quieta i amb el botó a punt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('./');
  await expect(dialeg(page)).toHaveClass(/llest/); await page.getByRole('button', { name: "Instal·la'l al telèfon" }).click(); await expect(page.locator('.maqueta')).toHaveClass(/p0/);
});

test('el dit cap amunt també pica, i al Safari nou assenyala els tres punts', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 664 }, hasTouch: true, locale: 'ca-ES' }), page = await c.newPage();
  await page.addInitScript(() => { localStorage.setItem('idioma', 'ca'); localStorage.setItem('idioma-triat', '1'); }); await simulaXarxa(page); await page.goto('./');
  await expect(dialeg(page).locator('canvas')).toHaveAttribute('data-t', /./);
  await page.mouse.move(195, 500); await page.mouse.down(); await page.mouse.move(195, 300, { steps: 5 }); await page.mouse.up();
  await expect(dialeg(page)).toHaveClass(/vol/); await salta(page);
  await expect(page.locator('.aqui.punts')).toBeVisible(); await expect(page.locator('.maq-boto')).toHaveText('•••'); expect(await sensePerdua(page)).toBeLessThanOrEqual(0); await c.close();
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
