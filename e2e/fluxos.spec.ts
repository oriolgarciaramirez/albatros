import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { comencaRonda, configura, sensePerdua, simulaXarxa } from './ajuda';

test.beforeEach(async ({ page }) => { await simulaXarxa(page); });

test('primer ús: explica la instal·lació abans de desar res', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /pantalla d'inici/ })).toBeVisible();
  await expect(page.getByText("Afegeix a la pantalla d'inici")).toBeVisible();
  await configura(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hola, Pau' })).toBeVisible();
});

test('un par és un sol toc, i qualsevol altre resultat dos com a màxim', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: '4 Par' }).tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('4');
  await page.getByRole('button', { name: 'Forat següent' }).tap();
  await expect(page.locator('.forat-num')).toHaveText('2');
  await page.getByRole('button', { name: 'Altres cops' }).tap();
  await page.getByRole('button', { name: '9 cops', exact: true }).tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('13');
  await page.getByRole('button', { name: 'Desfés' }).tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('4');
});

test('hàndicap de joc proposat segons slope i course rating', async ({ page }) => {
  await configura(page);
  await page.goto('./#/jugar?camp=terramar');
  // 18,4 × 133/113 + (70,7 − 72) = 20,36
  await expect(page.locator('.pas b').first()).toHaveText('20');
  await page.getByRole('radio', { name: '1 a 9' }).click();
  await expect(page.locator('.pas b').first()).toHaveText('10');
});

test('mode avió: 18 forats, tancar, reobrir i no perdre res @chromium', async ({ page, context }) => {
  await configura(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0))).toBeGreaterThan(15);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hola, Pau' })).toBeVisible();
  await comencaRonda(page, 'fontanals');
  for (let n = 1; n <= 9; n++) { await page.locator('.resultats .par').tap(); await page.getByRole('button', { name: 'Forat següent' }).tap(); }
  await expect(page.locator('.forat-num')).toHaveText('10');
  await page.close();
  const p2 = await context.newPage();
  await p2.goto('./');
  await p2.getByRole('button', { name: 'Continuar ronda' }).tap();
  await expect(p2.locator('.forat-num')).toHaveText('10');
  await expect(p2.locator('.joc-peu .totals')).toContainText('36');
  for (let n = 10; n <= 17; n++) { await p2.locator('.resultats .par').tap(); await p2.getByRole('button', { name: 'Forat següent' }).tap(); }
  await p2.locator('.resultats .par').tap();
  await p2.getByRole('button', { name: 'Acaba', exact: true }).tap();
  await p2.getByRole('button', { name: 'Confirma i acaba' }).tap();
  await expect(p2.getByRole('heading', { name: 'Fontanals Golf Club' })).toBeVisible();
  await expect(p2.locator('.dada', { hasText: 'Cops' }).first()).toContainText('72');
  await expect(p2.locator('.dada', { hasText: 'Diferencial' })).toContainText('0,3'); // (72 − 71,6) × 113/137
  await context.setOffline(false);
});

test('si iOS tanca l\'app abans que la base de dades escrigui, no es perd l\'últim toc', async ({ page, context }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: any[]) { if (this.name === 'rondes') throw new Error('sense escriptura'); return put.apply(this, a as any); } as any;
  });
  await page.locator('.resultats .par').tap();
  await page.getByRole('button', { name: 'Forat següent' }).tap();
  await expect(page.locator('.forat-num')).toHaveText('2');
  await page.close();
  const p2 = await context.newPage();
  await p2.goto('./');
  await p2.getByRole('button', { name: 'Continuar ronda' }).tap();
  await expect(p2.locator('.forat-num')).toHaveText('2');
  await expect(p2.locator('.joc-peu .totals')).toContainText('4');
});

test('exportar, esborrar i importar recupera les mateixes dades', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'pp-el-valles-golf');
  await page.locator('.resultats .par').tap();
  await page.goto('./#/ajustos');
  await page.evaluate(() => { (navigator as any).canShare = undefined; });
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporta totes les dades' }).click()]);
  const cami = await d.path();
  const abans = JSON.parse(readFileSync(cami, 'utf8')).dades;
  await page.getByRole('button', { name: 'Esborra totes les dades' }).click();
  await page.getByRole('button', { name: 'Continua', exact: true }).click();
  await page.getByRole('button', { name: 'Esborra-ho tot' }).click();
  await expect(page.getByRole('heading', { name: 'Benvingut a Albatros' })).toBeVisible();
  await page.getByRole('button', { name: 'Comença', exact: true }).click();
  await page.goto('./#/ajustos');
  await page.getByTestId('importa').setInputFiles(cami);
  await page.getByRole('button', { name: 'Substitueix' }).click();
  await expect(page.getByText('Dades recuperades')).toBeVisible();
  await page.evaluate(() => { (navigator as any).canShare = undefined; });
  const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporta totes les dades' }).click()]);
  const despres = JSON.parse(readFileSync(await d2.path(), 'utf8')).dades;
  const net = (x: any) => ({ ...x, perfil: x.perfil.map((p: any) => ({ ...p, rondesDesDeCopia: 0, ultimaCopia: null })) });
  expect(net(despres)).toEqual(net(abans));
});

test('fitxa: Com arribar-hi, font i data de cada preu', async ({ page }) => {
  await configura(page);
  await page.goto('./#/camps/terramar');
  await expect(page.getByRole('link', { name: 'Com arribar-hi' })).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=41.226856,1.781298');
  await expect(page.getByText('140 €')).toBeVisible();
  await expect(page.locator('.grup', { hasText: 'Green fees' }).first()).toContainText('golfterramar.com, 22/12/2026');
  await page.goto('./#/camps/golf-lleida');
  await expect(page.locator('.grup', { hasText: 'Green fees' }).first()).toContainText('No disponible');
});

test('el temps no pot bloquejar la targeta', async ({ page }) => {
  await page.context().unrouteAll();
  await simulaXarxa(page, 'error');
  await configura(page);
  await page.goto('./#/camps/terramar');
  await expect(page.getByText('Sense previsió', { exact: true })).toBeVisible();
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('4');
});

test('GPS: distàncies al green i mesura d’un cop', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.2272, longitude: 1.7832, accuracy: 6 });
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Activa GPS' }).tap();
  await expect(page.getByText(/Només funciona amb l'app oberta/)).toBeVisible();
  await page.getByRole('button', { name: 'Activa', exact: true }).tap();
  await expect(page.locator('.gps-peu')).toContainText('±6 m');
  await expect(page.locator('.gps-tres .mig b')).toHaveText('186');
  await page.getByRole('button', { name: 'Mesura cop' }).tap();
  await context.setGeolocation({ latitude: 41.2284, longitude: 1.78335, accuracy: 22 });
  await expect(page.getByText(/poc precís/)).toBeVisible();
  await page.getByRole('button', { name: /^Final:/ }).tap();
  await page.getByRole('button', { name: 'Ferro 7' }).tap();
  await expect(page.getByText(/Cop desat: 134/)).toBeVisible();
});

test('els mapes es veuen: tessel·les, marques i forat', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await configura(page);
  await page.goto('./#/camps');
  const tessela = page.waitForRequest(/topografic\/MON3857NW/);
  await page.getByRole('radio', { name: 'Mapa' }).click();
  await tessela;
  expect((await page.locator('.maplibregl-canvas').boundingBox())!.height).toBeGreaterThan(280);
  await expect(page.locator('.marca').first()).toBeVisible();
  await comencaRonda(page, 'terramar');
  const orto = page.waitForRequest(/orto\/MON3857NW/);
  await page.getByRole('button', { name: 'Mapa' }).tap();
  await orto;
  expect((await page.locator('.maplibregl-canvas').boundingBox())!.height).toBeGreaterThan(280);
  expect(errors).toEqual([]);
});

test('mode competició amaga recomanacions i vent', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await expect(page.getByText(/Vent de 14 km\/h/)).toBeVisible();
  await page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
  await page.getByRole('switch', { name: 'Mode competició' }).click();
  await page.getByRole('button', { name: 'Tanca' }).tap();
  await expect(page.getByText(/Vent de 14 km\/h/)).toHaveCount(0);
  await expect(page.getByText(/Mode competició\. Consulta les regles locals/)).toBeVisible();
  await expect(page.locator('.gps-tres .mig b')).toHaveText('374');
});

test('targeta pròpia: es recorda, reparteix els cops i es pot jugar a dues voltes', async ({ page }) => {
  await configura(page);
  await page.goto('./#/jugar?camp=pp-fornells');
  await expect(page.getByText('Copia-la de la targeta del club')).toBeVisible();
  const nou = page.getByRole('radio', { name: '9 forats', exact: true });
  if (await nou.count()) await nou.first().click();
  const n = await page.getByLabel(/^Hàndicap del forat/).count();
  await page.getByLabel('Hàndicap del forat 1', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  await expect(page.getByText(/han d'anar de l'1 al/).first()).toBeVisible();
  for (let i = 1; i <= n; i++) await page.getByLabel(`Hàndicap del forat ${i}`, { exact: true }).fill(String(i));
  await page.getByRole('button', { name: 'Més: par del forat 1', exact: true }).click();
  await page.getByRole('button', { name: 'Afegeix un acompanyant' }).click();
  await page.getByLabel('Nom 1').fill('Marta');
  if (n === 9) await page.getByRole('radio', { name: '18, dues voltes' }).click();
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  await expect(page.getByRole('button', { name: /Mostra tots els forats/ })).toContainText('Forat 1 de 18');
  await page.getByRole('button', { name: "Surt a l'inici. La ronda queda desada" }).click();
  await page.goto('./#/jugar');
  await page.getByRole('button', { name: 'Descarta-la i comença de nou' }).click();
  await page.getByRole('button', { name: 'Descarta', exact: true }).click();
  await page.goto('./#/camps/pp-fornells');
  await expect(page.getByText('Edita la teva targeta')).toBeVisible();
  await page.getByRole('button', { name: 'Jugar aquí' }).click();
  await expect(page.getByText('La teva targeta')).toBeVisible();
});

test('esborrar un resultat, corregir una ronda acabada i tornar-hi', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await page.getByRole('button', { name: 'Altres cops' }).tap();
  await page.getByRole('button', { name: 'Esborra el resultat' }).tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('–');
  await page.locator('.resultats .par').tap();
  await page.getByRole('button', { name: 'Opcions de la ronda' }).tap();
  await page.getByLabel('Notes de la ronda').fill('Greens ràpids');
  await page.getByRole('button', { name: 'Acaba la ronda' }).tap();
  await page.getByRole('button', { name: 'Confirma i acaba' }).tap();
  await expect(page.getByText('Greens ràpids')).toBeVisible();
  await page.getByRole('button', { name: 'Corregeix la targeta' }).click();
  await page.getByRole('button', { name: '5 Bogey' }).tap();
  await page.getByRole('button', { name: /^Torna a la ronda/ }).tap();
  await expect(page.locator('.dada', { hasText: 'Cops' }).first()).toContainText('5');
});

test('mapa del forat: tocar un punt en diu les distàncies', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Mapa' }).tap();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Centre del green' })).toBeVisible();
  const b = (await page.locator('.maplibregl-canvas').boundingBox())!;
  await page.waitForTimeout(500);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.locator('.dada', { hasText: 'Del tee al punt' })).toContainText(/\d+.m/);
  await expect(page.locator('.dada', { hasText: 'Del punt al green' })).toContainText(/\d+.m/);
});

test('GPS: en tornar a l\'app no ensenya una posició antiga', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.2272, longitude: 1.7832, accuracy: 6 });
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Activa GPS' }).tap();
  await page.getByRole('button', { name: 'Activa', exact: true }).tap();
  await expect(page.locator('.gps-tres .mig b')).toHaveText('186');
  await page.evaluate(() => {
    const posa = (h: boolean) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    (window as any).posa = posa;
    navigator.geolocation.watchPosition = () => 1; // encara no hi ha cap lectura nova
    posa(true);
    const ara = Date.now; Date.now = () => ara() + 60_000;
  });
  await page.waitForTimeout(100);
  await page.evaluate(() => (window as any).posa(false));
  await expect(page.getByText('Buscant senyal GPS…')).toBeVisible();
  await expect(page.locator('.gps-tres .mig b')).toHaveText('374');
});

test('una pantalla que falla no deixa l\'app en blanc', async ({ page }) => {
  await configura(page);
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok) => { const r = indexedDB.open('albatros'); r.onsuccess = () => ok(r.result); });
    const t = db.transaction('rondes', 'readwrite'); t.objectStore('rondes').put({ id: 'dolenta', estat: 'acabada', data: '2026-01-01T00:00:00Z', jugadors: [] });
    await new Promise((ok) => { t.oncomplete = ok; }); db.close();
  });
  await page.goto('./#/rondes');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Aquesta pantalla ha fallat' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exporta les dades' })).toBeVisible();
  await page.getByRole('link', { name: 'Camps' }).click();
  await expect(page.getByRole('heading', { name: 'Camps' })).toBeVisible();
});

test('camp sense targeta i camp manual', async ({ page }) => {
  await configura(page);
  await page.goto('./#/jugar?camp=pp-barcelona-teia');
  await expect(page.getByText('Copia-la de la targeta del club')).toBeVisible();
  await page.goto('./#/camp-nou');
  await page.getByLabel('Nom').fill('Camp de prova');
  await page.getByLabel('Latitud').fill('41,5');
  await page.getByLabel('Longitud').fill('2,1');
  await page.getByRole('radio', { name: '9 forats' }).click();
  await page.getByRole('button', { name: 'Desa el camp' }).click();
  await expect(page.getByRole('heading', { name: 'Camp de prova' })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar aquí' }).click();
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  await expect(page.getByRole('button', { name: 'Mostra tots els forats' })).toContainText('Forat 1 de 9');
});

for (const w of [375, 430]) test(`cap pantalla surt d'amplada i els botons fan 44 punts, a ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 812 });
  await configura(page);
  for (const r of ['', 'camps', 'camps/terramar', 'camps/cerdanya', 'camps/pp-can-pascual', 'jugar', 'jugar?camp=cerdanya', 'estadistiques', 'bossa', 'ajustos', 'ajustos/fonts', 'camp-nou', 'rondes', 'no-existeix']) {
    await page.goto(`./#/${r}`);
    await page.waitForTimeout(350);
    expect(await sensePerdua(page), r).toBeLessThanOrEqual(0);
    const petits = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, .fila[href], .accions a, .pestanyes a, summary')].filter((e) => e.offsetParent && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 39.5)).map((e) => `${e.className} ${e.textContent} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    expect(petits, r).toEqual([]);
    const lletra = await page.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([hidden]), select, textarea')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length);
    expect(lletra, r).toBe(0);
  }
});
