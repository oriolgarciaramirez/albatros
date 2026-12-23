import { expect, test, type Page } from '@playwright/test';
import { comencaRonda, configura } from './ajuda';

const F = 0.75, H = 1920;
/** Càmera i sensors simulats: una bandera de píxels coneguts, i el telèfon mirant cap on es digui */
async function simula(page: Page, pxBandera: number) {
  await page.addInitScript(({ px }) => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    const pinta = () => { const x = c.getContext('2d')!; x.fillStyle = '#9cc7e8'; x.fillRect(0, 0, 1080, 960); x.fillStyle = '#4d8a45'; x.fillRect(0, 960, 1080, 960); x.fillStyle = '#d02020'; x.fillRect(538, 960 - px, 4, px); };
    pinta(); setInterval(pinta, 50);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => c.captureStream(20) } });
    (window as unknown as { gira: unknown }).gira = (alpha: number, beta: number, gamma: number) => { for (const n of ['deviceorientationabsolute', 'deviceorientation']) { const e = new Event(n); for (const [k, v] of Object.entries({ alpha, beta, gamma, absolute: true })) Object.defineProperty(e, k, { value: v }); dispatchEvent(e); } };
  }, { px: pxBandera });
}
const mira = async (page: Page, rumb: number, alt = 0, n = 14) => { for (let i = 0; i < n; i++) { await page.evaluate(([r, a]) => (window as unknown as { gira: (a: number, b: number, c: number) => void }).gira((360 - r!) % 360, 90 + a!, 0), [rumb, alt]); await page.waitForTimeout(25); } await page.waitForTimeout(200); };

test('làser: mesura una bandera de mida coneguda, es calibra i es pot fer servir a la ronda', async ({ page, context }) => {
  const D = 140, px = (2.13 / D) * F * H; await simula(page, px);
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 41.2, longitude: 1.7, accuracy: 4 });
  await configura(page); await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Làser' }).tap(); await page.getByRole('button', { name: 'Engega el làser' }).tap();
  const l = page.getByRole('dialog', { name: 'Làser' }); await expect(l).toHaveAttribute('data-llest', 'si', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Mesura la bandera' }).tap();
  const cap = page.getByRole('slider', { name: 'Punta de la bandera' }), peu = page.getByRole('slider', { name: 'Peu de la bandera' }); await expect(peu).toHaveAttribute('aria-valuenow', '960');
  // Es porta la marca de dalt fins a la punta de debò
  await cap.focus(); for (let k = 0; k < 60; k++) { const v = Number(await cap.getAttribute('aria-valuenow')), fi = Math.round(960 - px); if (v === fi) break; await page.keyboard.press(v > fi ? 'ArrowUp' : 'ArrowDown'); }
  const m = Number((await page.locator('.laser-lectura b').innerText()).replace(/\D/g, '')); expect(Math.abs(m - D)).toBeLessThanOrEqual(4);
  await page.getByRole('button', { name: 'Repeteix' }).tap();
  // Calibratge amb una càmera de focal 0,75: la mateixa cosa a les dues línies
  const vista = await page.evaluate(() => ({ w: innerWidth, h: innerHeight })), escala = Math.max(vista.w / 1080, vista.h / H), graus = (2 * Math.atan(((0.3 * vista.h) / escala / H) / F) * 180) / Math.PI;
  await mira(page, 0, 0); await page.getByRole('button', { name: 'Calibra la càmera' }).tap(); await mira(page, 0, -graus / 2, 30); await page.getByRole('button', { name: 'És a la línia' }).tap(); await mira(page, 0, graus / 2, 30); await page.getByRole('button', { name: 'És a la línia' }).tap();
  await expect(page.getByText('Càmera calibrada')).toBeVisible(); expect(Math.abs(Number(await page.evaluate(() => localStorage.getItem('laser-focal'))) - F)).toBeLessThan(0.01);
  await page.getByRole('button', { name: 'Mesura la bandera' }).tap(); await page.getByRole('button', { name: 'Fes-la servir' }).tap();
  await expect(page.getByText('Bandera, amb làser')).toBeVisible();
});

test('làser: apuntant al green surt la distància del GPS, i mirant cap a una altra banda no', async ({ page, context }) => {
  await simula(page, 20); await context.grantPermissions(['geolocation']);
  await configura(page); await comencaRonda(page, 'fontanals');
  // Del tee del forat 1 al centre del seu green, amb les dades publicades
  const g = await page.evaluate(() => new Promise<{ tee: { lat: number; lng: number }; centre: { lat: number; lng: number } }>((ok) => { const q = indexedDB.open('albatros'); q.onsuccess = () => { const r = q.result.transaction('rondes').objectStore('rondes').getAll(); r.onsuccess = () => ok(r.result.at(-1).copia.recorregut.forats[0].posicions); }; }));
  const e = (g.centre.lng - g.tee.lng) * Math.cos((g.tee.lat * Math.PI) / 180), n = g.centre.lat - g.tee.lat, rumb = ((Math.atan2(e, n) * 180) / Math.PI + 360) % 360;
  const des = { latitude: g.centre.lat - n * 0.4, longitude: g.centre.lng - (g.centre.lng - g.tee.lng) * 0.4 }, metres = Math.hypot(e, n) * 0.4 * 111_200;
  await context.setGeolocation({ ...des, accuracy: 4 });
  await page.getByRole('button', { name: 'Làser' }).tap(); await page.getByRole('button', { name: 'Engega el làser' }).tap(); await expect(page.getByRole('dialog', { name: 'Làser' })).toHaveAttribute('data-llest', 'si', { timeout: 20_000 });
  const lect = page.locator('.laser-lectura'); await expect(async () => { await mira(page, rumb); await expect(lect).toContainText('Centre del green', { timeout: 500 }); }).toPass({ timeout: 20_000 });
  expect(Math.abs(Number((await lect.locator('b').innerText()).replace(/\D/g, '')) - metres)).toBeLessThan(4); await expect(page.locator('.laser-retol.g')).toBeVisible();
  await mira(page, rumb + 170, 0, 30); await expect(lect).not.toContainText('Centre del green');
});
