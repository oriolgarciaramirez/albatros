import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { acaba, comencaRonda, configura, obreOpcions, salta, simulaXarxa, saltaSiHiEs } from './ajuda';

// Contra l'emulador oficial de Firebase, amb les mateixes regles que es publiquen
const correu = (n: string) => `${n}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemple.cat`;
const CLAU = 'clau-de-prova-1';
async function omple(page: Page, mode: 'Crea un compte' | 'Ja en tinc', c: string, clau = CLAU) {
  await page.getByRole('radio', { name: mode }).click();
  await page.getByLabel('Correu electrònic').fill(c);
  await page.getByLabel('Contrasenya', { exact: true }).fill(clau);
  await page.getByRole('button', { name: mode === 'Ja en tinc' ? 'Entra' : 'Crea el compte', exact: true }).click();
}
async function primerCop(page: Page, mode: 'Crea un compte' | 'Ja en tinc', c: string, nom?: string) {
  await page.goto('./');
  const b = page.getByRole('button', { name: 'Continua al navegador igualment' });
  await saltaSiHiEs(page, b.or(page.getByLabel('Correu electrònic')));
  await expect(b.or(page.getByLabel('Correu electrònic'))).toBeVisible();
  if (await b.isVisible()) await b.click();
  await omple(page, mode, c);
  if (nom) { await page.getByLabel('Nom').fill(nom); await page.getByRole('button', { name: 'Comença', exact: true }).click(); await salta(page); await expect(page.getByRole('heading', { name: `Hola, ${nom}` })).toBeVisible(); }
}
const sincronitza = async (page: Page) => { await page.goto('./#/ajustos/compte'); await page.getByRole('button', { name: 'Sincronitza ara' }).click(); await expect(page.locator('.fila', { hasText: 'Sincronització' }).first()).toContainText('Al dia', { timeout: 15_000 }); };
const surt = async (page: Page) => { await page.goto('./#/ajustos/compte'); await page.getByRole('button', { name: 'Tanca la sessió' }).click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Tanca la sessió' }).click(); await saltaSiHiEs(page, page.getByRole('heading', { name: /Instal·la'l, |Benvingut/ })); };
const altre = async (c: BrowserContext) => { const cx = await c.browser()!.newContext({ baseURL: 'http://localhost:4173/albatros/', viewport: { width: 393, height: 659 }, hasTouch: true }); const p = await cx.newPage(); await simulaXarxa(p); return p; };

test.beforeEach(async ({ page }) => { await simulaXarxa(page); });

test('convidat que crea un compte: les dades pugen i el convidat queda buit', async ({ page }) => {
  const a = correu('a');
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await page.goto('./#/ajustos/compte');
  await expect(page.getByRole('switch', { name: "Puja les dades d'aquest telèfon" })).toBeChecked();
  await omple(page, 'Crea un compte', a);
  await expect(page.getByRole('heading', { name: 'Hola, Pau' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar ronda' }).tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('4');
  await sincronitza(page);
  await surt(page);
  // Entrar en un altre aparell: hi és tot
  const p2 = await altre(page.context());
  await primerCop(p2, 'Ja en tinc', a);
  await expect(p2.getByRole('heading', { name: 'Hola, Pau' })).toBeVisible();
  await expect(p2.getByRole('button', { name: 'Continuar ronda' })).toBeVisible();
  await p2.context().close();
});

test('dos usuaris al mateix telèfon: cadascú només veu les seves dades', async ({ page }) => {
  const a = correu('a'), b = correu('b');
  await primerCop(page, 'Crea un compte', a, 'Anna');
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
  await sincronitza(page); await surt(page);
  await primerCop(page, 'Crea un compte', b, 'Biel');
  await page.goto('./#/rondes');
  await expect(page.getByText('Encara no hi ha rondes')).toBeVisible();
  await surt(page);
  const c = page.getByRole('button', { name: 'Continua al navegador igualment' });
  if (await c.isVisible()) await c.click();
  await omple(page, 'Ja en tinc', a);
  await expect(page.getByRole('heading', { name: 'Hola, Anna' })).toBeVisible();
  await expect(page.locator('.grup', { hasText: 'Últimes rondes' })).toContainText('Terramar');
});

test('dos aparells: es juga sense connexió i cada forat es barreja', async ({ page }) => {
  const a = correu('a');
  await primerCop(page, 'Crea un compte', a, 'Anna');
  await comencaRonda(page, 'terramar');
  await sincronitza(page);
  const p2 = await altre(page.context());
  await primerCop(p2, 'Ja en tinc', a);
  await p2.getByRole('button', { name: 'Continuar ronda' }).tap();
  // El primer apunta l'1 sense connexió mentre el segon apunta el 2
  await page.context().setOffline(true);
  await page.goto('./#/'); await page.getByRole('button', { name: 'Continuar ronda' }).tap();
  await page.locator('.resultats .par').tap();
  await p2.getByRole('button', { name: 'Forat següent' }).tap();
  await p2.locator('.resultats .par').tap();
  await sincronitza(p2);
  await page.context().setOffline(false);
  await sincronitza(page); await sincronitza(p2);
  for (const p of [page, p2]) { await p.goto('./#/'); await p.getByRole('button', { name: 'Continuar ronda' }).tap(); await p.locator('.joc-peu .totals').tap(); await expect(p.getByRole('dialog').locator('.targeta tr.suma').last()).toContainText('8'); await p.getByRole('button', { name: 'Tanca' }).tap(); }
  await p2.context().close();
});

test('la partida oberta s\'actualitza sola quan canvia en un altre aparell', async ({ page }) => {
  const a = correu('a');
  await primerCop(page, 'Crea un compte', a, 'Anna');
  await comencaRonda(page, 'terramar');
  await page.waitForTimeout(4500);
  const p2 = await altre(page.context());
  await primerCop(p2, 'Ja en tinc', a);
  await p2.getByRole('button', { name: 'Continuar ronda' }).tap();
  await page.locator('.resultats .par').tap();
  await page.waitForTimeout(4500);
  await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(p2.locator('.joc-peu .totals')).toContainText('4', { timeout: 10_000 });
  await p2.context().close();
});

test('contrasenya equivocada, recuperació i esborrar el compte amb tot', async ({ page, request }) => {
  const a = correu('a');
  await primerCop(page, 'Crea un compte', a, 'Anna');
  await sincronitza(page);
  const uid = await page.evaluate(() => JSON.parse(localStorage.getItem('compte')!).uid);
  const docs = async () => ((await (await request.get(`http://127.0.0.1:8085/v1/projects/demo-rius/databases/(default)/documents/usuaris/${uid}/dades`, { headers: { Authorization: 'Bearer owner' } })).json()).documents ?? []).length;
  expect(await docs()).toBeGreaterThan(10);
  await page.getByRole('button', { name: 'Esborra el compte' }).click();
  await page.getByRole('dialog').getByLabel('Contrasenya').fill('no-es-aquesta');
  await page.getByRole('button', { name: 'Esborra-ho tot' }).click();
  await expect(page.getByText('El correu o la contrasenya no són correctes.')).toBeVisible();
  expect(await docs()).toBeGreaterThan(10);
  await page.getByRole('dialog').getByLabel('Contrasenya').fill(CLAU);
  await page.getByRole('button', { name: 'Esborra-ho tot' }).click();
  await saltaSiHiEs(page, page.getByRole('heading', { name: /Benvingut|Instal·la'l, / }));
  expect(await docs()).toBe(0);
  const c = page.getByRole('button', { name: 'Continua al navegador igualment' });
  if (await c.isVisible()) await c.click();
  await omple(page, 'Ja en tinc', a);
  await expect(page.getByText('El correu o la contrasenya no són correctes.')).toBeVisible();
  await page.getByRole('button', { name: 'He oblidat la contrasenya' }).click();
  await expect(page.getByText(/Si hi ha un compte amb aquest correu/)).toBeVisible();
});

test('tancar la sessió no queda encallat si el servidor no respon, i no es perd res', async ({ page }) => {
  const a = correu('h');
  await primerCop(page, 'Crea un compte', a, 'Pau');
  await page.route(/:8085\//, () => { /* no respon mai */ });
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await page.goto('./#/ajustos/compte');
  await page.getByRole('button', { name: 'Tanca la sessió' }).click();
  const d = page.getByRole('alertdialog');
  await expect(d).toContainText('es quedaran en aquest telèfon', { timeout: 12_000 });
  await d.getByRole('button', { name: 'Tanca la sessió' }).click();
  await saltaSiHiEs(page, page.getByRole('heading', { name: /Instal·la'l, |Benvingut/ }));
  await page.unroute(/:8085\//);
  await primerCop(page, 'Ja en tinc', a);
  await expect(page.getByRole('button', { name: 'Continuar ronda' })).toBeVisible();
});
