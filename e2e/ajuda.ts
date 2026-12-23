import type { CDPSession } from '@playwright/test';
import { expect, type Page } from '@playwright/test';

const dos = (n: number) => String(n).padStart(2, '0');
/** Sense xarxa externa: les proves no depenen de l'ICGC ni d'Open-Meteo. */
export async function simulaXarxa(page: Page, meteo: 'be' | 'error' = 'be') {
  const gif = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.context().route(/geoserveis\.icgc\.cat/, (r) => /\.pbf$/.test(r.request().url()) ? r.fulfill({ body: '', contentType: 'application/x-protobuf', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ body: gif, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  await page.context().route(/api\.open-meteo\.com/, (r) => {
    if (meteo === 'error') return r.abort();
    const dies = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() + i * 864e5); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; });
    const h = dies.flatMap((d) => Array.from({ length: 24 }, (_, k) => `${d}T${dos(k)}:00`));
    return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { hourly: { time: h, temperature_2m: h.map((_, i) => 8 + (i % 12)), precipitation_probability: h.map(() => 20), precipitation: h.map(() => 0.2), wind_speed_10m: h.map(() => 14), wind_gusts_10m: h.map(() => 28), wind_direction_10m: h.map(() => 315), weather_code: h.map(() => 2) }, daily: { time: dies, sunrise: dies.map((d) => d + 'T08:15'), sunset: dies.map((d) => d + 'T17:30') } } });
  });
}
export async function configura(page: Page, hi = '18,4') {
  await page.goto('./');
  await page.getByRole('button', { name: 'Continua al navegador igualment' }).click();
  const sense = page.getByRole('button', { name: 'Continua sense compte' });
  await expect(sense.or(page.getByRole('button', { name: 'Comença', exact: true }))).toBeVisible();
  if (await sense.isVisible()) await sense.click();
  await page.getByLabel('Nom').fill('Pau');
  await page.getByLabel('Hàndicap index').fill(hi);
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Pau' })).toBeVisible();
}
// El full puja amb una animació: el toc espera que s'aturi, com faria una persona
export const acaba = async (page: Page) => { await page.getByRole('dialog').evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished))); await page.getByRole('button', { name: 'Desa i acaba', exact: true }).tap(); await expect(page.getByRole('heading', { name: 'Resum' })).toBeVisible(); };
export const obreOpcions = (page: Page) => page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
export async function comencaRonda(page: Page, camp: string) {
  await page.goto(`./#/jugar?camp=${camp}`);
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  await expect(page.locator('.forat-num')).toHaveText('1');
}
export const sensePerdua = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Dits de debò, enviats al navegador com ho faria la pantalla. Només Chromium ho permet. */
export type P = [number, number];
export async function dits(c: CDPSession, cami: (u: number) => P[], passos = 14, ms = 12) {
  const T = (l: P[]) => l.map(([x, y], id) => ({ x, y, id })); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T(cami(0)) });
  for (let i = 1; i <= passos; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T(cami(i / passos)) }); await new Promise((ok) => setTimeout(ok, ms)); }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
