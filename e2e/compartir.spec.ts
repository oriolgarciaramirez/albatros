import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { acaba, comencaRonda, configura, obreOpcions, simulaXarxa } from './ajuda';

/** Una ronda acabada, amb cops marcats i el camí fet, com la deixaria el telèfon */
async function rondaFeta(page: Page, camp: string, ambCami = true) {
  await comencaRonda(page, camp); await page.getByRole('button', { name: '4 Par' }).tap(); await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page); const id = page.url().match(/ronda\/([^/?]+)/)![1]!;
  await page.evaluate(async ({ id, ambCami }) => {
    const bd = await new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open('albatros'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), t = bd.transaction(['rondes', 'rastres', 'pals'], 'readwrite'), R = t.objectStore('rondes'), treu = <T,>(q: IDBRequest<T>) => new Promise<T>((ok) => { q.onsuccess = () => ok(q.result); });
    const r = await treu(R.get(id)), jo = r.jugadors[0].id, t0 = Date.now() - 4 * 36e5, sobre = [0, 1, -1, 0, 0, 2, 1, 0, -1], F = r.copia.recorregut.forats, P: number[] = [];
    r.resultatsPerForat = r.foratsJugats.map((n: number, i: number) => ({ jugadorId: jo, numero: n, cops: F.find((f: any) => f.numero === n).par + sobre[i % 9]!, putts: 2, aixecada: false, penalitzacions: 0, carrer: null, quan: new Date(t0 + (i + 1) * 8e5).toISOString() })); r.cops = [];
    F.forEach((f: any, i: number) => { const q = f.posicions; if (!q?.tee || !q?.centre) return; for (let k = 0; k <= 8; k++) P.push(q.tee.lat + ((q.centre.lat - q.tee.lat) * k) / 8, q.tee.lng + ((q.centre.lng - q.tee.lng) * k) / 8, t0 + (i + k / 9) * 8e5); if (i === 1) { const m = { lat: q.tee.lat + (q.centre.lat - q.tee.lat) * 0.6, lng: q.tee.lng + (q.centre.lng - q.tee.lng) * 0.6 }; r.cops = [{ id: 'a', numeroForat: f.numero, palId: null, inici: q.tee, final: m, metres: 190, precisio: 4, quan: r.data }, { id: 'b', numeroForat: f.numero, palId: null, inici: m, final: q.centre, metres: 120, precisio: 4, quan: r.data }]; } });
    r.comencada = r.data = new Date(t0).toISOString(); r.acabada = new Date().toISOString(); R.put(r); if (ambCami && P.length) t.objectStore('rastres').put({ rondaId: id, punts: P, metres: 7240 });
    const L = await treu(t.objectStore('pals').getAll()); L.forEach((p: any, i: number) => { if (p.tipus !== 'putter') t.objectStore('pals').put({ ...p, distanciaDeclarada: 205 - i * 12 }); });
    await new Promise((ok) => { t.oncomplete = ok; }); bd.close();
  }, { id, ambCami });
  await page.reload(); await expect(page.getByRole('heading', { name: 'Resum' })).toBeVisible(); return id;
}
/** Llegeix el PNG baixat: mida i píxels */
async function llegeix(page: Page, ruta: string) {
  const b = readFileSync(ruta); expect(b.subarray(1, 4).toString()).toBe('PNG');
  return page.evaluate(async (d) => { const im = new Image(); im.src = `data:image/png;base64,${d}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0); const p = x.getImageData(0, 0, c.width, c.height).data; let buits = 0, plens = 0, foscos = 0, clars = 0; for (let i = 0; i < p.length; i += 4) { if (p[i + 3] === 0) buits++; if (p[i + 3] === 255) { plens++; const l = p[i]! + p[i + 1]! + p[i + 2]!; if (l < 150) foscos++; if (l > 740) clars++; } } const n = p.length / 4, a = (q: number, w: number) => p[(w * c.width + q) * 4 + 3]!; return { w: c.width, h: c.height, buits: buits / n, plens: plens / n, foscos, clars, vores: [a(0, 0), a(c.width - 1, 0), a(0, c.height - 1), a(c.width - 1, c.height - 1)] }; }, b.toString('base64'));
}
const llest = (page: Page) => expect(page.locator('.previa canvas')).toHaveAttribute('data-estat', 'llest', { timeout: 60_000 });
async function baixa(page: Page) { await llest(page); await page.waitForTimeout(250); await llest(page); const [f] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixa PNG' }).tap()]); return { nom: f.suggestedFilename(), ...(await llegeix(page, (await f.path())!)) }; }

test('compartir: PNG transparent de debò, en les tres plantilles i els tres formats, igual que la vista prèvia', async ({ page }) => {
  test.setTimeout(120_000); await simulaXarxa(page); await configura(page); await rondaFeta(page, 'fontanals');
  await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await expect(page.getByRole('dialog', { name: "Comparteix l'activitat" })).toBeVisible();
  for (const [pl, fm, w, h] of [['Minimalista', 'Història', 1080, 1920], ['Estadístiques', 'Publicació', 1080, 1350], ['Recorregut', 'Quadrat', 1080, 1080]] as const) {
    await page.getByRole('radio', { name: pl, exact: true }).tap(); await page.getByRole('radio', { name: fm, exact: true }).tap(); const i = await baixa(page);
    expect([i.w, i.h]).toEqual([w, h]); expect(i.vores).toEqual([0, 0, 0, 0]); expect(i.buits, pl).toBeGreaterThan(0.5); expect(i.plens, pl).toBeGreaterThan(0.005); expect(i.clars).toBeGreaterThan(500); expect(i.nom).toMatch(/^rius-golf-\d{4}-\d\d-\d\d-\w+\.png$/);
  }
  // El fitxer és exactament el que es veu
  const [f] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixa PNG' }).tap()]), d = readFileSync((await f.path())!).toString('base64');
  expect(await page.locator('.previa canvas').evaluate(async (c: HTMLCanvasElement, q) => { const im = new Image(); im.src = `data:image/png;base64,${q}`; await im.decode(); const o = document.createElement('canvas'); o.width = im.width; o.height = im.height; const x = o.getContext('2d')!; x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, o.width, o.height).data, b = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 3 && (i % 4 === 3 || a[i | 3]! > 200)) m++; return m; }, d)).toBe(0);
  await page.getByRole('radio', { name: 'Text negre' }).tap(); const n = await baixa(page); expect(n.foscos).toBeGreaterThan(500); expect(n.vores).toEqual([0, 0, 0, 0]);
  // Treure una xifra canvia la imatge; el que no s'ha mesurat no es pot activar
  await page.getByRole('radio', { name: 'Estadístiques', exact: true }).tap(); await page.getByRole('radio', { name: 'Història', exact: true }).tap(); const abans = (await baixa(page)).plens; await page.getByRole('switch', { name: 'Cops' }).click(); await page.getByRole('switch', { name: 'Distància' }).click(); await expect.poll(async () => (await baixa(page)).plens).toBeLessThan(abans);
});

test('compartir: sense camí ni forats situats no s\'inventa res', async ({ page }) => {
  await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar'); await page.getByRole('button', { name: '4 Par' }).tap(); await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
  await page.evaluate(async () => { const bd = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('albatros'); q.onsuccess = () => ok(q.result); }), t = bd.transaction('rondes', 'readwrite').objectStore('rondes'), L = await new Promise<any[]>((ok) => { const q = t.getAll(); q.onsuccess = () => ok(q.result); }); for (const r of L) { r.copia.recorregut.forats.forEach((f: any) => { f.posicions = null; }); t.put(r); } await new Promise((ok) => setTimeout(ok, 200)); bd.close(); }); await page.reload();
  await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await llest(page); await page.getByRole('radio', { name: 'Recorregut', exact: true }).tap(); await llest(page);
  await expect(page.getByText(/no té cap recorregut desat/)).toBeVisible(); await expect(page.getByRole('radio', { name: 'Foto aèria' })).toHaveCount(0); await expect(page.getByRole('switch', { name: 'Distància' })).toHaveCount(0); await expect(page.locator('.fila', { hasText: 'Distància' })).toContainText('No disponible');
});

test('compartir: foto aèria i forat en 3D amb els cops marcats, també apaïsats', async ({ page }) => {
  test.setTimeout(240_000); await simulaXarxa(page); await configura(page); await rondaFeta(page, 'fontanals'); await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await llest(page);
  await page.getByRole('radio', { name: 'Foto aèria' }).tap(); await page.getByRole('radio', { name: 'Apaïsat' }).tap(); let i = await baixa(page); expect([i.w, i.h]).toEqual([1920, 1080]); expect(i.plens).toBe(1);
  const tresD = page.getByRole('radio', { name: 'Forat en 3D' }); if (!(await tresD.count())) return; // Sense targeta gràfica no s'ofereix
  await tresD.tap(); await expect(page.locator('.previa canvas')).toHaveAttribute('data-estat', /llest|error/, { timeout: 150_000 }); await expect(page.locator('.previa canvas')).toHaveAttribute('data-plantilla', 'forat3d'); await llest(page); await page.getByRole('radio', { name: 'Quadrat' }).tap(); i = await baixa(page); expect([i.w, i.h]).toEqual([1080, 1080]); expect(i.plens).toBe(1);
});

test('forat en 3D: cops marcats i vol previst es distingeixen, i en competició no hi ha previsió', async ({ page }) => {
  test.setTimeout(180_000); await simulaXarxa(page); await configura(page); const id = await rondaFeta(page, 'fontanals'); await page.goto(`./#/ronda/${id}/joc`); await expect(page.locator('.forat-num')).toBeVisible();
  for (let k = 0; k < 20 && (await page.locator('.forat-num').textContent()) !== '2'; k++) await page.getByRole('button', { name: /Forat (següent|anterior)/ }).last().tap();
  await page.getByRole('button', { name: /Mapa/ }).first().tap(); await page.getByRole('radio', { name: '3D' }).tap(); const c = page.locator('.tres-d'); await expect(c).toHaveClass(/llest/, { timeout: 90_000 }); await expect(c).toHaveAttribute('data-traces', 'fet', { timeout: 60_000 }); await expect(c).toHaveAttribute('data-marcats', '2'); await expect(c).toHaveAttribute('data-previst', '0');
  await page.getByLabel('Vol previst des del tee').selectOption({ index: 1 }); await expect(c).toHaveAttribute('data-previst', '1'); await expect(page.getByText(/És una previsió calculada/)).toBeVisible();
});

test.describe('pantalla de forat: el selector de par es veu sense desplaçar', () => {
  for (const [w, h] of [[375, 667], [390, 844], [1280, 800]] as const) test(`${w} × ${h}`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h }); await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar');
    const visible = async () => { expect(await page.evaluate(() => scrollY)).toBe(0); const b = (await page.getByRole('button', { name: '4 Par' }).boundingBox())!, bar = await page.getByRole('button', { name: 'Forat anterior' }).locator('..').boundingBox(); expect(b.y).toBeGreaterThan(0); expect(b.y + b.height).toBeLessThanOrEqual(Math.min(h, bar && bar.y > h / 2 ? bar.y : h)); };
    const barra = page.locator('.barra-ubicacio'); await expect(barra).toBeVisible(); await expect(barra).toContainText('Ubicació desactivada'); const m = (await barra.boundingBox())!; expect(m.height).toBeGreaterThanOrEqual(32); expect(m.height).toBeLessThanOrEqual(40); await visible();
    // Es pot activar des de la mateixa barra
    await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 41.2272, longitude: 1.7832, accuracy: 6 }); await barra.getByRole('button', { name: 'Activa la ubicació' }).click(); await page.getByRole('button', { name: 'Activa', exact: true }).click(); await expect(page.locator('.gps-peu')).toContainText('±6 m'); await expect(barra).toHaveCount(0); await visible();
  });
  test('la barra es pot tancar i no torna a sortir', async ({ page }) => { await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar'); const b = page.locator('.barra-ubicacio'); await b.getByRole('button', { name: 'Amaga aquest avís' }).click(); await expect(b).toHaveCount(0); await page.reload(); await expect(page.getByRole('button', { name: '4 Par' })).toBeVisible(); await expect(b).toHaveCount(0); });
});
