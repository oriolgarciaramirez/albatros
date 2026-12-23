import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { acaba, comencaRonda, configura, obreOpcions, salta, sensePerdua, simulaXarxa } from './ajuda';

test.beforeEach(async ({ page }) => { await simulaXarxa(page); });

test('primer ús: explica la instal·lació abans de desar res', async ({ page }) => {
  await page.goto('./');
  await salta(page);
  await expect(page.getByRole('heading', { name: "Instal·la'l, Albert" })).toBeVisible();
  await expect(page.locator('.passos').getByText("Afegeix a la pantalla d'inici")).toBeVisible();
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
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0)), { timeout: 30_000 }).toBeGreaterThan(15);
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
  await acaba(p2);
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
  await expect(page.getByRole('heading', { name: /Qui juga|Benvingut/ })).toBeVisible();
  if (await page.getByRole('button', { name: 'Continua sense compte' }).isVisible()) await page.getByRole('button', { name: 'Continua sense compte' }).click();
  await page.getByRole('button', { name: 'Comença', exact: true }).click(); await salta(page);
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

test('fitxa: enllaços directes, preus i cap font a la vista', async ({ page }) => {
  await configura(page);
  await page.goto('./#/camps/terramar');
  await expect(page.getByRole('link', { name: 'Arribar-hi' })).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=41.226856,1.781298');
  await expect(page.getByRole('link', { name: 'Truca' })).toHaveAttribute('href', /^tel:\+34/);
  await expect(page.getByText('140 €')).toBeVisible();
  await expect(page.getByText(/^Font:|Última verificació/)).toHaveCount(0);
  await page.goto('./#/camps/golf-lleida');
  await expect(page.locator('.grup', { hasText: 'Preus per jugar' }).first()).toContainText('No disponible');
});

test('llibre de forats: mapa, distàncies, nota i historial', async ({ page }) => {
  await configura(page);
  await page.goto('./#/camps/terramar');
  await page.getByRole('radio', { name: 'Forats' }).click();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.locator('.fila', { hasText: 'Centre del green' })).toContainText('373');
  await page.getByRole('button', { name: 'Forat 3', exact: true }).click();
  await expect(page.locator('.forat-num')).toHaveText('3');
  await page.getByLabel('Nota del forat 3').fill('Curt i a la dreta');
  await comencaRonda(page, 'terramar');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Forat següent' }).tap();
  await expect(page.getByText('Curt i a la dreta')).toBeVisible();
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
  // El GPS simulat repeteix l'hora de l'última lectura. Després de cada toc n'arriba una de nova, com en un telèfon
  const marca = async (nom: string | RegExp, g: { latitude: number; longitude: number; accuracy: number }) => { await page.getByRole('button', { name: nom }).tap(); await context.setGeolocation(g); };
  await marca('Pico aquí', { latitude: 41.2272, longitude: 1.7832, accuracy: 6 });
  await expect(page.getByText(/Punt de sortida marcat, ±6 m/)).toBeVisible();
  await context.setGeolocation({ latitude: 41.2284, longitude: 1.78335, accuracy: 22 });
  await expect(page.getByText(/poc precís/)).toBeVisible();
  await marca(/^La bola és aquí:/, { latitude: 41.2284, longitude: 1.78335, accuracy: 22 });
  await page.getByRole('button', { name: 'Fes-la servir igualment' }).tap({ timeout: 15_000 });
  await expect(page.getByText(/no comptarà per a la distància del pal/)).toBeVisible();
  await page.getByRole('button', { name: 'Ferro 7' }).tap();
  await expect(page.getByText(/Cop desat: 134/)).toBeVisible();
  // El cop següent surt d'on era la bola, sense tornar a marcar
  await context.setGeolocation({ latitude: 41.2287, longitude: 1.78335, accuracy: 5 });
  await marca(/^La bola és aquí: 33/, { latitude: 41.2287, longitude: 1.78335, accuracy: 5 });
  await page.getByLabel('Distància del làser (m)').fill('36');
  await page.getByRole('button', { name: 'Sand wedge' }).tap();
  await expect(page.getByText(/Cop desat: 36/)).toBeVisible();
  // Làser fins a la bandera
  await page.getByRole('button', { name: 'Làser', exact: true }).tap(); await page.getByRole('button', { name: 'Escriu la del meu telèmetre' }).tap();
  await page.getByLabel('Fins a la bandera (m)').fill('17');
  await page.getByRole('button', { name: 'Fes-la servir' }).tap();
  await expect(page.locator('.gps-tres .mig')).toContainText('Bandera, amb làser');
  await expect(page.locator('.gps-tres .mig b')).toHaveText('17');
  // Traça, amb edició
  await page.getByRole('button', { name: 'Cops 2' }).tap();
  await expect(page.locator('.mapa[data-traca="fet"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.etiqueta-mapa')).toHaveCount(2);
  await page.getByRole('button', { name: /1\. Ferro 7/ }).tap();
  await page.getByRole('button', { name: 'Ferro 6' }).tap();
  await page.getByRole('button', { name: 'Desa', exact: true }).tap();
  await expect(page.getByRole('button', { name: /1\. Ferro 6/ })).toContainText('no compta: GPS poc precís');
});

test('mesura lliure: dos punts, layups i obstacles', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: 'Mapa' }).tap();
  const m = page.locator('.maplibregl-canvas');
  await expect(m).toBeVisible();
  await page.waitForTimeout(800);
  const b = (await m.boundingBox())!;
  await m.click({ position: { x: b.width * 0.5, y: b.height * 0.6 } });
  await m.click({ position: { x: b.width * 0.55, y: b.height * 0.35 } });
  await expect(page.locator('.punt-mesura')).toHaveCount(2);
  await expect(page.locator('.etiqueta-mapa')).toHaveCount(3);
  const n = async (t: string) => Number((await page.locator('.dada', { hasText: t }).locator('b').textContent())!.replace(/\D/g, ''));
  const total = (await n('Del tee al punt')) + (await n('Entre els dos punts')) + (await n('Del punt al green'));
  expect(total).toBeGreaterThan(250);
  await page.getByRole('button', { name: 'Mostra els layups' }).tap();
  await expect(page.getByRole('heading', { name: 'Layups' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Obstacles' })).toBeVisible();
});

test('els mapes es veuen: tessel·les, marques i forat', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await configura(page);
  await page.goto('./#/camps');
  // El mapa de tot Catalunya surt del mapa general propi: cap tessel·la vectorial d'un mega per veure la primera imatge
  const pesades: string[] = []; page.on('request', (q) => { if (/mapa-base2\/vt\//.test(q.url())) pesades.push(q.url()); });
  const tessela = page.waitForResponse((r) => /\/mapa\/\d+\/\d+\/\d+\.webp$/.test(r.url()) && r.ok()), noms = page.waitForResponse((r) => r.url().endsWith('/mapa/llocs.json') && r.ok());
  await page.getByRole('radio', { name: 'Mapa' }).click();
  await Promise.all([tessela, noms]); await expect(page.locator('.marca').first()).toBeVisible(); await page.waitForTimeout(1200); expect(pesades).toEqual([]);
  await expect(page.locator('.llegenda-mapa')).toContainText('78');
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
  await expect(page.getByText(/Vent .* 14 km\/h, segons/)).toBeVisible();
  await obreOpcions(page);
  await page.getByRole('switch', { name: 'Mode competició' }).click();
  await page.getByRole('button', { name: 'Tanca' }).tap();
  await expect(page.getByText(/Vent .* 14 km\/h, segons/)).toHaveCount(0);
  await expect(page.getByText(/Mode competició\. Consulta les regles locals/)).toBeVisible();
  await expect(page.locator('.gps-tres .mig b')).toHaveText('373');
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
  await page.getByRole('radio', { name: 'Amb més jugadors' }).click();
  await page.getByRole('button', { name: 'Jugador nou' }).click();
  await page.getByRole('dialog').getByLabel('Nom').fill('Marta');
  await page.getByRole('dialog').getByRole('button', { name: 'Desa' }).click();
  await expect(page.getByRole('button', { name: /^Marta/ })).toHaveAttribute('aria-pressed', 'true');
  if (n === 9) await page.getByRole('radio', { name: '18, dues voltes' }).click();
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  await expect(page.getByRole('button', { name: /Mostra tots els forats/ })).toContainText('Forat 1 de 18');
  await page.getByRole('button', { name: "Surt a l'inici. La ronda queda desada" }).click();
  await page.goto('./#/camps/pp-fornells');
  await page.getByRole('radio', { name: 'Forats' }).click();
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
  await obreOpcions(page);
  await page.getByLabel('Notes de la ronda').fill('Greens ràpids');
  await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap();
  await acaba(page);
  await expect(page.getByText('Greens ràpids')).toBeVisible();
  await page.getByRole('button', { name: 'Corregeix' }).click();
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
  await expect(page.locator('.gps-tres .mig b')).toHaveText('373');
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
  for (const r of ['', 'camps', 'camps/terramar', 'camps/cerdanya', 'camps/pp-can-pascual', 'jugar', 'jugar?camp=cerdanya', 'estadistiques', 'bossa', 'golfista', 'ajustos', 'ajustos/credits', 'ajustos/personalitza', 'ajustos/compte', 'ajustos/ajuda', 'privacitat', 'jugadors', 'camp-nou', 'rondes', 'coach', 'coach/nou', 'coach/pla', 'coach/escalfament', 'coach/rutina', 'coach/metronom', 'coach/compara', 'coach/joc/par18', 'reptes', 'repte?d=WzEsInN0YWJsZWZvcmQiLCIiLCJSaXUiLDI3XQ', 'repte?d=res', 'no-existeix']) {
    await page.goto(`./#/${r}`);
    await page.waitForTimeout(350);
    expect(await sensePerdua(page), r).toBeLessThanOrEqual(0);
    const petits = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, .fila[href], .accions a, .pestanyes a, summary')].filter((e) => e.offsetParent && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 39.5)).map((e) => `${e.className} ${e.textContent} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    expect(petits, r).toEqual([]);
    const lletra = await page.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([hidden]), select, textarea')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length);
    expect(lletra, r).toBe(0);
  }
});

test('partida en curs: es veu a tota l\'app, es continua, es deixa i s\'esborra', async ({ page }) => {
  await configura(page);
  await comencaRonda(page, 'terramar');
  await page.locator('.resultats .par').tap();
  await page.getByRole('button', { name: /^Surt a l'inici/ }).tap();
  for (const r of ['camps', 'camps/fontanals', 'estadistiques', 'ajustos']) { await page.goto(`./#/${r}`); await expect(page.getByRole('region', { name: 'Partida en curs' })).toBeVisible(); }
  await page.locator('.partida .cos').tap();
  await expect(page.locator('.joc-peu .totals')).toContainText('4');
  await obreOpcions(page);
  await page.getByRole('button', { name: /^Desa i surt/ }).tap();
  await page.getByRole('button', { name: 'Opcions de la partida' }).tap();
  await page.getByRole('button', { name: /^Surt sense desar/ }).tap();
  await page.getByRole('button', { name: 'Esborra la partida' }).tap();
  await expect(page.locator('.partida')).toHaveCount(0);
  await page.goto('./#/rondes');
  await expect(page.getByText('Encara no hi ha rondes')).toBeVisible();
});

test('match play amb un jugador nou i resum final', async ({ page }) => {
  await configura(page);
  await page.goto('./#/jugar?camp=terramar');
  await page.getByRole('radio', { name: 'Amb més jugadors' }).click();
  await page.getByRole('button', { name: 'Jugador nou' }).click();
  await page.getByRole('dialog').getByLabel('Nom').fill('Marta');
  await page.getByRole('dialog').getByLabel('Hàndicap index').fill('18,4');
  await page.getByRole('dialog').getByRole('button', { name: 'Desa' }).click();
  await page.getByLabel('Modalitat').selectOption('match');
  await page.getByRole('button', { name: 'Començar ronda' }).click();
  for (let n = 1; n <= 10; n++) {
    await page.getByRole('button', { name: /^\d Birdie/ }).tap();
    await page.getByRole('button', { name: /apunta el par a Marta/ }).tap();
    await page.getByRole('button', { name: 'Forat següent' }).tap();
  }
  await expect(page.locator('.marcador')).toHaveText('Pau guanya 10 i 8');
  await obreOpcions(page);
  await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap();
  await acaba(page);
  await expect(page.locator('.grup', { hasText: 'Resultat de la partida' })).toContainText('Pau guanya 10 i 8');
});

test('preferits i filtres: estrella, accés des d\'Inici i filtre visible que es treu', async ({ page }) => {
  await configura(page);
  await page.goto('./#/camps');
  await page.getByRole('button', { name: 'Afegeix Club de Golf Terramar a preferits' }).click();
  await page.getByRole('button', { name: 'Només preferits' }).click();
  await expect(page.locator('.fila-doble')).toHaveCount(1);
  await page.getByRole('button', { name: 'Treu el filtre Preferits' }).click();
  expect(await page.locator('.fila-doble').count()).toBeGreaterThan(50);
  await page.goto('./#/');
  await page.locator('.tira a').first().click();
  await expect(page.getByRole('heading', { name: 'Club de Golf Terramar' })).toBeVisible();
});

test('personalització: ordre d\'Inici i què s\'apunta, sense tria de tema', async ({ page }) => {
  await configura(page);
  await page.goto('./#/ajustos/personalitza');
  await expect(page.getByRole('heading', { name: 'Tema' })).toHaveCount(0); await expect(page.getByRole('radiogroup', { name: 'Color' })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Últimes rondes' }).click();
  await page.getByRole('radio', { name: 'Ràpid' }).click();
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Últimes rondes' })).toHaveCount(0);
  await comencaRonda(page, 'terramar');
  await expect(page.getByRole('group', { name: 'Putts' })).toHaveCount(0);
});

for (const [codi, nom, titol, camps] of [['es', 'Castellano', '¿Quién juega?', 'Campos'], ['en', 'English', "Who's playing?", 'Courses']] as const)
  test(`idioma ${codi}: cap text sense traduir en tot el recorregut`, async ({ page }) => {
    test.skip(!process.env.PROVES, 'cal la versió de proves');
    const falten = () => page.evaluate(() => [...((globalThis as any).__falten as Set<string>)]);
    await page.goto('./');
    await salta(page);
    await page.getByRole('radio', { name: nom }).click();
    await page.locator('.boto.suau').click();
    await page.locator('.boto.suau').last().click();
    await expect(page.getByRole('heading', { name: titol })).toBeVisible();
    await page.locator('input').first().fill('Pau');
    await page.locator('main .boto').last().click();
    await page.locator('.obertura-salta').click();
    await expect(page.locator('.pestanyes').getByRole('link', { name: camps })).toBeVisible();
    for (const r of ['camps', 'camps/terramar', 'camps/cerdanya', 'camps/ribera-salada', 'camps/pp-can-pascual', 'jugar?camp=terramar', 'jugar?camp=pp-fornells', 'estadistiques', 'bossa', 'golfista', 'ajustos', 'ajustos/credits', 'ajustos/personalitza', 'ajustos/compte', 'ajustos/ajuda', 'privacitat', 'jugadors', 'camp-nou', 'rondes', 'coach', 'coach/nou', 'coach/pla', 'coach/escalfament', 'coach/rutina', 'coach/metronom', 'coach/compara', 'coach/joc/par18', 'reptes', 'repte?d=WzEsInN0YWJsZWZvcmQiLCIiLCJSaXUiLDI3XQ', 'repte?d=res', 'no-existeix']) {
      await page.goto(`./#/${r}`); await page.waitForTimeout(200);
      for (const b of await page.locator('.segment.bloc button').all()) { await b.click(); await page.waitForTimeout(80); if (await page.getByRole('alertdialog').count()) await page.keyboard.press('Escape'); }
    }
    await page.goto('./#/jugar?camp=terramar');
    await page.locator('main .boto').last().click();
    await page.locator('.resultats .par').tap();
    await page.locator('.joc-cap .rodo').last().tap();
    await page.waitForTimeout(200);
    expect(await falten()).toEqual([]);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', codi);
  });

test('amb la xarxa lenta, mana l\'últim idioma triat', async ({ page }) => {
  await simulaXarxa(page);
  await page.route(/assets\/en-.*\.js/, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await page.goto('./');
  await salta(page);
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('radio', { name: 'Castellano' }).click();
  await expect(page.locator('h1').first()).toContainText('Instálala');
  await page.waitForTimeout(2000);
  await expect(page.locator('h1').first()).toContainText('Instálala');
});

test('relleu: perfil, vista 3D amb vol i caigudes del green, també en el mode competició', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await configura(page);
  await page.goto('./#/camps/terramar');
  await page.getByRole('radio', { name: 'Forats' }).click();
  await page.getByRole('radio', { name: 'Perfil' }).click();
  await expect(page.locator('.perfil')).toBeVisible();
  await expect(page.getByText(/Fins al green: [+−]?\d/)).toBeVisible();
  await page.getByRole('radio', { name: '3D', exact: true }).click();
  const vola = page.getByRole('button', { name: "Sobrevola'l" });
  await expect(vola).toBeEnabled({ timeout: 40_000 });
  await vola.click();
  await expect(page.locator('.tres-d .retol')).toContainText('Al green en queden');
  await page.getByRole('button', { name: 'Atura' }).click();
  await page.getByRole('radio', { name: 'Green', exact: true }).click();
  await expect(page.locator('svg.green')).toBeVisible();
  await expect(page.getByText(/En conjunt cau|Sense una caiguda clara/)).toBeVisible();
  // Distància ajustada durant la ronda, i amagada en competició
  await comencaRonda(page, 'terramar');
  await expect(page.locator('.juga-com')).toContainText(/Juga com a \d+/);
  await obreOpcions(page);
  await page.getByRole('switch', { name: 'Mode competició' }).click();
  await page.getByRole('button', { name: 'Tanca' }).first().click();
  await expect(page.locator('.juga-com')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mapa' }).tap();
  await expect(page.getByRole('radio', { name: '3D' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('coach: joc de putt amb puntuació, pla i sessió feta', async ({ page }) => {
  await configura(page);
  await page.goto('./#/estadistiques');
  await page.locator('a[href="#/coach"]').first().tap();
  await page.getByText('Escala d\'1, 2 i 3 metres').tap();
  for (let i = 0; i < 15; i++) await page.getByRole('button', { name: i % 5 < 3 ? 'Dins' : 'Fora', exact: true }).tap();
  await expect(page.locator('.temporitzador b').first()).toContainText('18 de 30');
  await expect(page.locator('.fila', { hasText: 'Millor' })).toContainText('18');
  await page.goto('./#/coach/pla');
  await expect(page.getByText('Encara no hi ha prou dades teves')).toBeVisible();
  await page.getByRole('button', { name: 'Marca-la com a feta' }).first().tap();
  await expect(page.getByRole('button', { name: 'Sessió feta' })).toHaveCount(1); // ja és a la base de dades
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sessió feta' })).toHaveCount(1);
});

test('coach: metrònom i rutina', async ({ page }) => {
  await configura(page);
  await page.goto('./#/coach/metronom');
  await expect(page.getByText('Pujada de 0,80 s i baixada de 0,27 s')).toBeVisible();
  await page.getByRole('button', { name: 'Fes-lo sonar' }).tap();
  await expect(page.getByRole('button', { name: 'Atura' })).toBeVisible();
  await page.getByRole('button', { name: 'Atura' }).tap();
  await page.goto('./#/coach/rutina');
  await page.getByLabel('Pas 1', { exact: true }).fill('El meu primer pas');
  await page.getByLabel('Pas 2', { exact: true }).focus();
  await expect(page.getByRole('button', { name: 'Torna a la rutina de sèrie' })).toBeVisible(); await page.reload();
  await expect(page.getByLabel('Pas 1', { exact: true })).toHaveValue('El meu primer pas');
});

test('coach: dos vídeos es desen al telèfon, es dibuixen, es comparen i no surten a la còpia', async ({ page }) => {
  await configura(page);
  const fora: string[] = []; page.on('request', (r) => { if (r.method() !== 'GET') fora.push(r.url()); });
  for (const vista of ['De cara', 'Des de darrere']) {
    await page.goto('./#/coach/nou');
    await page.getByRole('radio', { name: vista, exact: true }).tap();
    await page.locator('input[type=file][accept^="video"]').setInputFiles('e2e/swing.webm');
    await expect(page.getByRole('heading', { name: vista, level: 1 })).toBeVisible({ timeout: 20_000 });
  }
  await expect.poll(() => page.evaluate(() => { const v = document.querySelector('video'); return v ? [v.readyState > 1, Math.round(v.duration * 10) / 10] : null; })).toEqual([true, 3.3]);
  await page.getByRole('button', { name: 'Línia', exact: true }).tap();
  await page.evaluate(() => scrollTo(0, 0));
  const q = (await page.locator('.video-caixa').first().boundingBox())!;
  await page.mouse.move(q.x + 40, q.y + 60); await page.mouse.down(); await page.mouse.move(q.x + 120, q.y + 200, { steps: 4 }); await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Esborra els dibuixos' })).toBeEnabled();
  await page.goto('./#/coach/compara');
  await expect(page.getByLabel('Vídeo A').locator('option:not([value=""])')).toHaveCount(2);
  const o = await page.getByLabel('Vídeo A').locator('option').evaluateAll((l) => l.map((x) => (x as HTMLOptionElement).value).filter(Boolean));
  expect(o).toHaveLength(2);
  await page.getByLabel('Vídeo A').selectOption(o[0]!); await page.getByLabel('Vídeo B').selectOption(o[1]!);
  await expect(page.locator('.costat video')).toHaveCount(2);
  await page.getByLabel('Posició dels dos vídeos').fill('0.5');
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLVideoElement>('.costat video')].map((v) => Math.round(v.currentTime * 10) / 10))).toEqual([2.2, 2.2]);
  await page.goto('./#/ajustos');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporta totes les dades' }).click()]);
  expect(readFileSync(await d.path(), 'utf8')).not.toContain('"videos"');
  expect(fora).toEqual([]);
});

test('coach: analitza un vídeo sintètic amb tempo conegut @chromium', async ({ page }) => {
  test.skip(!process.env.PROVES, 'triga: només a la versió de proves');
  test.setTimeout(300_000);
  await configura(page);
  await page.goto('./#/coach/nou');
  await page.locator('input[type=file][accept^="video"]').setInputFiles('e2e/swing.webm');
  await page.getByRole('button', { name: 'Analitza el swing' }).tap();
  const t = page.locator('.obs', { hasText: 'Tempo' });
  await expect(t).toBeVisible({ timeout: 240_000 });
  const r = parseFloat((await t.locator('strong').innerText()).replace(',', '.'));
  expect(r).toBeGreaterThan(2.4); expect(r).toBeLessThan(3.8); // la veritat és 3,1
});

test('repte: qui no té l\'app el veu, l\'accepta i el supera amb un joc', async ({ page }) => {
  const codi = Buffer.from(JSON.stringify([1, 'joc', 'rellotge', 'Núria', 7])).toString('base64url');
  await page.goto(`./#/repte?d=${codi}`);
  await expect(page.getByText('Núria et repta')).toBeVisible();
  await page.getByRole('button', { name: "Comença amb Riu's Golf" }).tap();
  await configura(page);
  await page.goto('./#/reptes');
  await page.getByLabel('Tens un repte?').fill('una cosa qualsevol');
  await page.getByRole('button', { name: 'Obre el repte' }).tap();
  await expect(page.getByText("Aquest enllaç no és un repte")).toBeVisible();
  await page.getByLabel('Tens un repte?').fill(`Núria et repta! https://exemple.test/albatros/#/repte?d=${codi}`);
  await page.getByRole('button', { name: 'Obre el repte' }).tap();
  await page.getByRole('button', { name: 'Accepta el repte' }).tap();
  await expect(page.getByRole('heading', { name: 'El rellotge', level: 1 })).toBeVisible();
  for (let i = 0; i < 12; i++) await page.getByRole('button', { name: i < 9 ? 'Dins' : 'Fora', exact: true }).tap();
  await expect(page.locator('.temporitzador b').first()).toContainText('9 de 12');
  await page.goto('./#/reptes');
  await expect(page.getByText('Superat! Núria havia fet 7 punts')).toBeVisible();
});

test('vídeo de la ronda i rècords', async ({ page, browserName }) => {
  test.setTimeout(120_000);
  await configura(page);
  for (const cops of ['5', '4']) {
    await comencaRonda(page, 'terramar');
    await page.getByRole('button', { name: cops === '4' ? '4 Par' : '5 Bogey' }).tap();
    await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
    await page.waitForTimeout(1100);
  }
  await expect(page.getByRole('heading', { name: /Rècord.* personal/ })).toBeVisible();
  await expect(page.locator('.fila', { hasText: 'Millor forat' })).toContainText('Par');
  await page.getByRole('button', { name: 'Vídeo', exact: true }).tap();
  // Es crea sol, es veu mentre es fa i, en acabar, és un vídeo de debò de quinze segons com a màxim
  const v = page.locator('video.pellicula');
  if (browserName === 'chromium') {
    await expect(page.locator('canvas.pellicula').or(v)).toBeVisible(); await expect(v).toBeVisible({ timeout: 90_000 });
    const d = await v.evaluate(async (x: HTMLVideoElement) => { if (!x.videoWidth) await new Promise((ok) => x.addEventListener('loadedmetadata', ok, { once: true })); return { w: x.videoWidth, h: x.videoHeight, d: x.duration }; }); expect([d.w, d.h].sort((a, b) => a - b)).toEqual([expect.any(Number), expect.any(Number)]); expect(d.h / d.w).toBeCloseTo(16 / 9, 2); expect(d.w).toBeGreaterThanOrEqual(720); expect(d.d).toBeGreaterThan(5); expect(d.d).toBeLessThanOrEqual(15.2);
    const [f] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Comparteix el vídeo' }).tap()]); expect(readFileSync(await f.path()).length).toBeGreaterThan(50_000);
    // Tornar-hi no el torna a fer
    await page.getByRole('button', { name: 'Tanca' }).last().tap(); await page.getByRole('button', { name: 'Vídeo', exact: true }).tap(); await expect(v).toBeVisible({ timeout: 2000 });
  } else await expect(v.or(page.locator('canvas.pellicula')).or(page.getByText('Aquest navegador no pot crear vídeos'))).toBeVisible();
});

test('bossa: es tria un pal, s\'omple des del catàleg i es pot personalitzar sense perdre res', async ({ page }) => {
  await configura(page);
  await page.goto('./#/bossa');
  // Agrupats per tipus, amb els que toquen a cada grup, i cap vista plana
  await expect(page.locator('.grup-pals h3')).toHaveText(['Driver', 'Fustes', 'Híbrids', 'Ferros', 'Wedges', 'Putter']); await expect(page.getByRole('region', { name: 'Ferros' }).locator('.pal')).toHaveCount(5); await expect(page.getByRole('region', { name: 'Wedges' }).locator('.pal')).toHaveCount(4); await expect(page.getByRole('radio', { name: 'Plana' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Afegeix a Híbrids' }).tap(); await expect(page.getByLabel('Tipus', { exact: true })).toHaveValue('hibrid'); await page.getByRole('dialog').getByRole('button', { name: 'Tanca' }).tap();
  await page.getByRole('region', { name: 'Ferros' }).locator('.pal', { hasText: 'Ferro 7' }).tap();
  await page.getByLabel('Vara', { exact: true }).fill('Meva, a mida');
  await page.getByRole('button', { name: /Busca'l al catàleg/ }).tap();
  await page.getByLabel('Cerca marca o model').fill('t150');
  await page.getByRole('button', { name: /Titleist T150/ }).tap();
  await expect(page.getByLabel('Loft en graus')).toHaveValue('32');
  await expect(page.getByLabel('Vara', { exact: true })).toHaveValue('Meva, a mida');
  await page.getByLabel('Loft en graus').fill('31');
  await expect(page.getByText('El de sèrie fa 32,0°')).toBeVisible();
  await page.getByRole('button', { name: 'Desa', exact: true }).tap();
  const fila = page.locator('.pal', { hasText: 'Ferro 7' });
  await expect(fila).toContainText('Titleist T150 · 31°', { timeout: 20_000 });
  await page.reload();
  await expect(fila).toContainText('Titleist T150 · 31°', { timeout: 20_000 });
  // Un model que no hi és
  await page.locator('.pal', { hasText: 'Putter' }).tap();
  await page.getByRole('button', { name: /Busca'l al catàleg/ }).tap();
  await page.getByLabel('Cerca marca o model').fill('El meu putter artesà');
  await expect(page.getByText('No és al catàleg')).toBeVisible();
  await page.getByRole('button', { name: /a mà/ }).last().tap();
  await expect(page.getByLabel('Model', { exact: true })).toHaveValue('El meu putter artesà');
});

test('bossa: surt en 3D des del primer moment, es toca un pal i surt', async ({ page }) => {
  await configura(page);
  await page.goto('./#/bossa');
  const c = page.locator('.bossa-3d canvas'), fora = page.getByText('no pot dibuixar la bossa en 3D');
  await expect(page.locator('.bossa-3d[data-llest]').or(fora)).toBeVisible({ timeout: 20_000 });
  if (await fora.isVisible()) return; // sense WebGL queda la llista
  await page.waitForTimeout(800); await page.evaluate(() => scrollTo(0, 0));
  const q = (await c.boundingBox())!;
  for (const x of [0.5, 0.45, 0.55, 0.6]) { await page.touchscreen.tap(q.x + q.width * x, q.y + q.height * 0.22); await page.waitForTimeout(500); if (await page.locator('.fitxa-pal').isVisible()) break; }
  await expect(page.locator('.fitxa-pal')).toBeVisible();
  // La segona vegada hi ha la foto de l'última, també en 3D, mentre es prepara
  await page.goto('./#/'); await page.goto('./#/bossa'); await expect(page.locator('.bossa-foto').or(page.locator('.bossa-caixa[data-3d=llest]')).first()).toBeVisible({ timeout: 1500 });
});

test('golfista: surt a l\'inici, es personalitza, es desa i mai no és a la pantalla de forat', async ({ page }) => {
  await configura(page);
  const inici = page.locator('.heroi .golfista img');
  await expect(inici).toBeVisible({ timeout: 40_000 });
  const abans = await inici.getAttribute('src');
  await page.getByRole('button', { name: 'El meu golfista' }).tap();
  await expect(page.getByRole('heading', { name: 'El meu golfista' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Birdie/ })).toHaveCount(0); const part = (n: string) => page.getByRole('radiogroup', { name: 'Què vols canviar' }).getByRole('radio', { name: n, exact: true }).tap();
  await part('Ulls'); await page.getByRole('radiogroup', { name: 'Ulls', exact: true }).getByRole('radio').nth(2).tap(); await page.getByRole('slider', { name: /Separació/ }).first().fill('0.5');
  await part('Barba'); const plena = page.getByRole('radio', { name: 'Plena' }); await plena.tap(); await expect(plena).toHaveAttribute('aria-checked', 'true'); await part('Cos');
  const esquerra = page.getByRole('switch', { name: /Jugo amb l'esquerra/ }); await esquerra.tap(); await expect(esquerra).toBeChecked();
  await page.getByRole('slider', { name: /Estatura/ }).fill('-0.5'); await page.waitForTimeout(400);
  await page.reload();
  await part('Barba'); await expect(plena).toHaveAttribute('aria-checked', 'true'); await part('Ulls'); await expect(page.getByRole('radiogroup', { name: 'Ulls', exact: true }).getByRole('radio').nth(2)).toHaveAttribute('aria-checked', 'true'); await expect(page.getByRole('slider', { name: /Separació/ }).first()).toHaveValue('0.5'); await part('Cos'); await expect(page.getByRole('slider', { name: /Estatura/ })).toHaveValue('-0.5');
  await page.goto('./#/');
  await expect.poll(() => inici.getAttribute('src'), { timeout: 40_000 }).not.toBe(abans);
  // El perfil l'ensenya quan no hi ha foto, i la pantalla de forat no
  await page.goto('./#/ajustos'); await expect(page.locator('img[src^="data:image/png"]').first()).toBeVisible({ timeout: 40_000 });
  await comencaRonda(page, 'terramar');
  await expect(page.getByRole('button', { name: '4 Par' })).toBeVisible();
  expect(await page.locator('img[src^="data:image"], .escenari, .golfista').count()).toBe(0);
});

test('golfista: canviar-li l\'aspecte no repeteix cap gest ni torna a muntar l\'escena', async ({ page }) => {
  test.setTimeout(150_000);
  await configura(page); await page.goto('./#/golfista');
  const e = page.locator('.escenari-3d'), tresD = page.getByRole('button', { name: "Veure'l en 3D" }); await expect(page.locator('.escenari')).toBeVisible(); if (await tresD.isVisible()) await tresD.tap(); await expect(e).toHaveAttribute('data-llest', 'golfista', { timeout: 40_000 }); await expect(e).toHaveAttribute('data-gest', 'repos');
  await page.getByRole('button', { name: 'Swing' }).tap(); await expect(e).toHaveAttribute('data-gest', 'swing'); await expect(e).toHaveAttribute('data-gest', 'repos', { timeout: 60_000 });
  const gestos = await page.evaluate(() => { const c = document.querySelector('.escenari-3d')! as HTMLElement, l: string[] = []; new MutationObserver(() => l.push(c.dataset.gest!)).observe(c, { attributeFilter: ['data-gest'] }); (window as unknown as { gestos: string[] }).gestos = l; return l.length; }); expect(gestos).toBe(0);
  const toca = async (g: string, n: number) => { const abans = Number((await e.getAttribute('data-vestits')) ?? 0); await page.getByRole('radiogroup', { name: g }).getByRole('radio').nth(n).tap(); await expect.poll(async () => Number(await e.getAttribute('data-vestits')), { timeout: 30_000 }).toBeGreaterThan(abans); };
  const part = (n: string) => page.getByRole('radiogroup', { name: 'Què vols canviar' }).getByRole('radio', { name: n, exact: true }).tap(); await part('Roba'); await toca('Polo', 3); await toca('Pantalons', 2); await part('Cabell'); await toca('Cabell', 3); await part('Barba'); await toca('Barba', 2); await part('Nas'); await toca('Nas', 3);
  expect(await page.evaluate(() => (window as unknown as { gestos: string[] }).gestos)).toEqual([]); await expect(e).toHaveAttribute('data-escenes', '1');
});

test('inici: portada amb accés a la partida, dreceres i cap barra repetida', async ({ page }) => {
  await configura(page);
  await expect(page.locator('.coberta')).toBeVisible(); await expect(page.locator('.p-fons img.llesta')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Començar ronda' })).toBeVisible();
  await comencaRonda(page, 'terramar');
  await page.getByRole('button', { name: '4 Par' }).tap();
  await page.goto('./#/');
  await expect(page.getByRole('button', { name: 'Continuar ronda' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Partida en curs' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Opcions de la partida' }).tap();
  await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
  await page.goto('./#/'); await page.getByRole('button', { name: '1 ronda' }).tap();
  await expect(page.getByRole('heading', { name: 'Rondes' })).toBeVisible();
});

test('fitxa del club: fotos amb autor i llicència, i fotos pròpies que es queden al telèfon', async ({ page }) => {
  await configura(page); await page.goto('./#/camps/sant-cugat');
  const g = page.locator('.galeria'), foto = g.locator('figure img').first(); await expect(foto).toBeVisible(); expect(await foto.evaluate(async (i: HTMLImageElement) => { await i.decode(); return i.naturalWidth; })).toBeGreaterThan(600);
  await expect(g.locator('figcaption').first()).toContainText('CC BY-SA'); await g.getByRole('button', { name: /Amplia la foto/ }).first().tap();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', /creativecommons\.org/); await page.getByRole('button', { name: 'Tanca' }).last().tap();
  // Un club sense cap foto lliure ho diu, i l'usuari n'hi pot posar una
  await page.goto('./#/camps/montanya'); await expect(page.getByText('Encara no hi ha cap foto lliure')).toBeVisible();
  await page.locator('.galeria input[type=file]').setInputFiles('public/icona-512.png'); await expect(g.locator('.galeria-tira > figure')).toHaveCount(1); await expect(page.getByText('Encara no hi ha cap foto lliure')).toHaveCount(0);
  await page.reload(); await expect(g.locator('.galeria-tira > figure')).toHaveCount(1); await g.getByRole('button', { name: /Foto teva/ }).tap(); await page.getByRole('button', { name: 'Esborra la foto' }).tap(); await page.getByRole('button', { name: 'Esborra', exact: true }).tap(); await expect(g.locator('.galeria-tira > figure')).toHaveCount(0);
});

test('jugar: el botó de començar és sempre a la vista, i el mode ràpid passa sol de forat', async ({ page }) => {
  await configura(page);
  await page.goto('./#/jugar?camp=terramar');
  await expect(page.getByRole('button', { name: /Començar ronda/ })).toBeInViewport({ ratio: 0.9 });
  await page.getByRole('button', { name: /Començar ronda/ }).tap();
  await obreOpcions(page); await page.getByRole('radio', { name: 'Ràpid' }).tap(); await expect(page.getByRole('switch', { name: /Passa sol/ })).toBeChecked(); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '4 Par' }).tap();
  await expect(page.locator('.forat-num')).toHaveText('2');
  // Tornar enrere i corregir no fa saltar res
  await page.getByRole('button', { name: 'Forat anterior' }).tap(); await page.getByRole('button', { name: '5 Bogey' }).tap(); await page.waitForTimeout(1500);
  await expect(page.locator('.forat-num')).toHaveText('1');
});

test('mapa: tres capes, terreny en 3D i fitxa del camp', async ({ page }) => {
  await configura(page);
  await page.goto('./#/camps'); await page.getByRole('radio', { name: 'Mapa' }).tap();
  const m = page.locator('.mapa'); await expect(page.locator('.mapa-botons')).toBeVisible({ timeout: 30_000 });
  for (const [nom, capa] of [['Relleu', 'relleu'], ['Satèl·lit', 'satellit']] as const) { await page.getByRole('button', { name: 'Capes del mapa' }).tap(); await page.getByRole('radio', { name: nom }).tap(); await expect(m).toHaveAttribute('data-capa', capa); }
  await page.getByRole('button', { name: 'Terreny en 3D' }).tap(); await expect(page.getByRole('button', { name: 'Terreny en 3D' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByPlaceholder('Nom o municipi').fill('terramar'); await page.getByRole('button', { name: 'Club de Golf Terramar' }).first().dispatchEvent('click');
  await expect(page.locator('.fitxa-mapa')).toContainText('Club de Golf Terramar'); await expect(page.getByRole('button', { name: 'Vola-hi' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Obre la fitxa' })).toBeVisible();
});

test('la primera vegada l\'app surt en castellà, i qui havia triat un altre idioma el conserva', async ({ browser }) => {
  for (const [desat, codi] of [[{}, 'es'], [{ idioma: 'ca' }, 'es'], [{ idioma: 'ca', 'idioma-triat': '1' }, 'ca'], [{ idioma: 'en' }, 'en']] as const) {
    const c = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: Object.entries(desat).map(([name, value]) => ({ name, value })) }] } }), p = await c.newPage(); await p.goto('http://localhost:4173/albatros/'); await expect(p.locator('html')).toHaveAttribute('lang', codi); await expect(p.locator('h1').first()).toContainText({ es: 'Instálala', ca: "Instal·la'l", en: 'Install' }[codi]); await c.close();
  }
});

test('mapa: tocar un camp hi acosta, amb la seva imatge i sense mosaics pesats', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'el recompte de peticions només es mira en un motor'); await simulaXarxa(page); await configura(page); const vt: string[] = [], imatges: string[] = []; page.on('request', (r) => { const u = r.url(); if (/mapa-base2\/vt\//.test(u)) vt.push(u); if (/mapa\/camps\//.test(u)) imatges.push(u); });
  await page.goto('./#/camps'); await page.getByRole('radio', { name: 'Mapa' }).tap(); await expect(page.locator('.mapa-botons')).toBeVisible({ timeout: 30_000 }); await page.getByPlaceholder('Nom o municipi').fill('terramar'); await page.getByRole('button', { name: 'Club de Golf Terramar' }).first().dispatchEvent('click');
  await expect.poll(() => imatges.some((u) => u.endsWith('/terramar.webp'))).toBe(true); await page.waitForTimeout(2500); expect(vt.length).toBeGreaterThan(0); expect(vt.filter((u) => Number(u.match(/vt\/(\d+)\//)![1]) < 14)).toEqual([]);
  await page.getByRole('button', { name: 'Tot Catalunya' }).tap(); await expect(page.locator('.fitxa-mapa')).toHaveCount(0);
});
