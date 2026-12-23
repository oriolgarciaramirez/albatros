import { expect, test, type Page } from '@playwright/test';
import { comencaRonda, configura, simulaXarxa, salta } from './ajuda';

/**
 * GPS de mentida que es comporta com el del telèfon: el seguiment en viu pot quedar-se amb una posició vella,
 * i una petició amb maximumAge 0 dona sempre la d'ara.
 */
async function gpsFals(page: Page) {
  await page.addInitScript(() => {
    const g = { viu: { lat: 41.2272, lng: 1.7832, acc: 6 }, ara: null as null | { lat: number; lng: number; acc: number }, error: 0, opcions: [] as PositionOptions[], espera: 30 };
    (window as any).gps = g;
    const pos = (p: { lat: number; lng: number; acc: number }) => ({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.acc }, timestamp: Date.now() }) as GeolocationPosition;
    const actius = new Map<number, number>(); let n = 0;
    const llanca = (o: PositionOptions | undefined, ok: PositionCallback, no?: PositionErrorCallback | null) => {
      const fresc = (o?.maximumAge ?? 0) === 0;
      if (fresc && g.error) no?.({ code: g.error, message: '' } as GeolocationPositionError);
      else ok(pos(fresc ? g.ara ?? g.viu : g.viu));
    };
    navigator.geolocation.watchPosition = (ok, no, o) => { const id = ++n; g.opcions.push(o ?? {}); actius.set(id, window.setInterval(() => llanca(o, ok, no), 200)); setTimeout(() => actius.has(id) && llanca(o, ok, no), g.espera); return id; };
    navigator.geolocation.clearWatch = (id) => { clearInterval(actius.get(id)); actius.delete(id); };
    navigator.geolocation.getCurrentPosition = (ok, no, o) => { g.opcions.push(o ?? {}); setTimeout(() => llanca(o, ok, no), g.espera); };
  });
}
const posa = (page: Page, x: object) => page.evaluate((y) => Object.assign((window as any).gps, y), x);
const origen = (page: Page) => page.evaluate(() => { const k = Object.keys(localStorage).find((q) => q === 'mesura' || q.startsWith('mesura@')); return k ? (JSON.parse(localStorage.getItem(k)!) as { punt: { lat: number; lng: number }; forat: number; precisio: number }) : null; });
async function alTee(page: Page) {
  await gpsFals(page); await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Activa GPS' }).tap();
  await page.getByRole('button', { name: 'Activa', exact: true }).tap();
  await expect(page.locator('.gps-peu')).toContainText('±6 m');
}
async function copFet(page: Page, lat: number, pal: string) {
  const p = { lat, lng: 1.7832, acc: 6 };
  await posa(page, { ara: p, viu: p });
  await expect(page.getByRole('button', { name: /^La bola és aquí: \d/ })).toBeEnabled();
  await page.getByRole('button', { name: /^La bola és aquí/ }).tap();
  await page.getByRole('button', { name: pal }).tap();
  await expect(page.getByText(/^Cop desat/)).toBeVisible();
  await expect.poll(async () => (await origen(page))?.punt.lat).toBe(lat);
}

test.describe('10.1 posició nova en marcar un cop', () => {
  test('«Pico aquí» demana una posició nova i no agafa la del seguiment', async ({ page }) => {
    await alTee(page);
    // El jugador s'ha mogut i el seguiment encara no ho sap
    await posa(page, { ara: { lat: 41.2275, lng: 1.7832, acc: 5 } });
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2275);
    expect(await page.evaluate(() => (window as any).gps.opcions.at(-1))).toMatchObject({ maximumAge: 0, enableHighAccuracy: true });
  });
  test('«La bola és aquí» també', async ({ page }) => {
    await alTee(page);
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2272);
    await posa(page, { viu: { lat: 41.2280, lng: 1.7832, acc: 6 } });
    const b = page.getByRole('button', { name: /^La bola és aquí: \d\d/ }); await expect(b).toBeVisible();
    await posa(page, { ara: { lat: 41.2284, lng: 1.7832, acc: 6 } });
    await b.tap(); await page.getByRole('button', { name: 'Ferro 7' }).tap();
    await expect(page.getByText(/^Cop desat: 133/)).toBeVisible();
  });
  test('amb poca precisió avisa, i només desa si l\'usuari ho confirma', async ({ page }) => {
    await alTee(page);
    await posa(page, { ara: { lat: 41.2275, lng: 1.7832, acc: 38 } });
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    const d = page.getByRole('alertdialog'); await expect(d).toContainText('±38 m', { timeout: 15_000 });
    expect(await origen(page)).toBeNull();
    await d.getByRole('button', { name: 'No la desis' }).tap();
    await expect(d).toBeHidden(); expect(await origen(page)).toBeNull();
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    await d.getByRole('button', { name: 'Fes-la servir igualment' }).tap({ timeout: 15_000 });
    await expect.poll(async () => (await origen(page))?.precisio).toBe(38);
  });
  for (const [codi, text] of [[1, /permís d'ubicació/], [2, /No s'ha pogut obtenir la ubicació/], [3, /ha trigat massa/]] as const)
    test(`error ${codi} del GPS: ho diu i no desa res`, async ({ page }) => {
      await alTee(page);
      await posa(page, { error: codi });
      await page.getByRole('button', { name: 'Pico aquí' }).tap();
      await expect(page.getByRole('alertdialog')).toContainText(text, { timeout: 15_000 });
      expect(await origen(page)).toBeNull();
    });
});

test.describe('10.2 desfer un cop', () => {
  test('desfer torna la ronda i també el punt de sortida', async ({ page }) => {
    await alTee(page);
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2272);
    await copFet(page, 41.2284, 'Ferro 7'); await copFet(page, 41.229, 'Sand wedge');
    const desfes = page.getByRole('button', { name: 'Desfés' });
    await desfes.tap(); await expect(page.getByRole('button', { name: 'Cops 1' })).toBeVisible(); expect((await origen(page))!.punt.lat).toBe(41.2284);
    await desfes.tap(); await expect(page.getByRole('button', { name: 'Cops', exact: true })).toBeDisabled(); expect((await origen(page))!.punt.lat).toBe(41.2272);
    // I marcar la sortida també es pot desfer
    await desfes.tap(); await expect(page.getByRole('button', { name: 'Pico aquí' })).toBeVisible(); expect(await origen(page)).toBeNull();
  });
  test('esborrar l\'últim cop des de la traça torna el punt de sortida', async ({ page }) => {
    await alTee(page);
    await page.getByRole('button', { name: 'Pico aquí' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2272);
    await copFet(page, 41.2284, 'Ferro 7'); await copFet(page, 41.229, 'Sand wedge');
    await page.getByRole('button', { name: 'Cops 2' }).tap();
    await page.getByRole('button', { name: /^2\. Sand wedge/ }).tap();
    await page.getByRole('button', { name: 'Esborra el cop' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2284);
    await page.getByRole('button', { name: /^1\. Ferro 7/ }).tap();
    await page.getByRole('button', { name: 'Esborra el cop' }).tap();
    await expect.poll(async () => (await origen(page))?.punt.lat).toBe(41.2272);
  });
  test('desfer un resultat no s\'emporta les notes escrites després', async ({ page }) => {
    await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar');
    await page.getByRole('button', { name: '4 Par' }).tap();
    await page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
    await page.getByRole('textbox', { name: 'Notes de la ronda' }).fill('Greens ràpids'); await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Desfés' }).tap();
    await expect(page.getByRole('button', { name: '4 Par' })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
    await expect(page.getByRole('textbox', { name: 'Notes de la ronda' })).toHaveValue('Greens ràpids');
  });
});

test('10.3 el punt de sortida es desa per usuari', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('prova')) { localStorage.setItem('prova', '1'); localStorage.setItem('compte', JSON.stringify({ uid: 'anna', correu: 'anna@exemple.cat' })); } });
  await gpsFals(page); await simulaXarxa(page);
  await page.goto('./');
  await salta(page);
  await page.getByRole('button', { name: 'Continua al navegador igualment' }).click();
  const sense = page.getByRole('button', { name: 'Continua sense compte' }), nom = page.getByLabel('Nom');
  await expect(sense.or(nom)).toBeVisible(); if (await sense.isVisible()) await sense.click();
  await nom.fill('Anna'); await page.getByRole('button', { name: 'Comença', exact: true }).click(); await salta(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Activa GPS' }).tap(); await page.getByRole('button', { name: 'Activa', exact: true }).tap();
  await expect(page.locator('.gps-peu')).toContainText('±6 m');
  await page.getByRole('button', { name: 'Pico aquí' }).tap();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mesura')))).toEqual(['mesura@anna']);
  await page.reload();
  await expect(page.getByRole('button', { name: /^La bola és aquí/ })).toBeVisible();
});

test('10.5 cap crida a vibrate on no existeix, i cada toc té resposta visible', async ({ page }) => {
  await page.addInitScript(() => { (window as any).vibra = 0; Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); });
  await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar');
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  const par = page.getByRole('button', { name: '4 Par' });
  await par.tap();
  await expect(par).toHaveAttribute('data-resposta', /./);
  await page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
  // L'interruptor natiu de l'iPhone és l'únic control web que fa resposta hàptica
  if (await page.evaluate(() => 'switch' in HTMLInputElement.prototype)) await expect(page.locator('input[type=checkbox][switch]').first()).toBeAttached();
  expect(errors).toEqual([]);
});
