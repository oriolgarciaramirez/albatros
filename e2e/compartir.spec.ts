import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { acaba, comencaRonda, configura, dits, obreOpcions, simulaXarxa } from './ajuda';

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

const peca = (page: Page, n: string) => page.getByRole('radiogroup', { name: 'Plantilla' }).getByRole('radio', { name: n, exact: true });
test('compartir: les targetes, en tots els formats i fons, són exactament el que es veu', async ({ page }) => {
  test.setTimeout(150_000); await simulaXarxa(page); await configura(page); await rondaFeta(page, 'fontanals');
  await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await expect(page.getByRole('dialog', { name: "Comparteix l'activitat" })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Plantilla' }).getByRole('radio')).toHaveCount(await page.getByRole('radio', { name: 'Forat en 3D' }).count() ? 8 : 7); await expect(peca(page, 'Comparativa')).toHaveCount(0); // Sense rondes anteriors no hi ha res a comparar
  // Una història surt transparent sense tocar res, en PNG, a totes les targetes
  await expect(page.getByRole('radio', { name: 'Transparent' })).toHaveAttribute('aria-checked', 'true');
  let i = await baixa(page);
  for (const pl of ['Resum', 'Estadístiques', 'Evolució', 'Moments', 'Recorregut', 'Adhesiu']) { await peca(page, pl).tap(); i = await baixa(page); expect([i.w, i.h], pl).toEqual([1080, 1920]); expect(i.vores, pl).toEqual([0, 0, 0, 0]); expect(i.buits, pl).toBeGreaterThan(0.3); expect(i.nom, pl).toMatch(/\.png$/); }
  // La publicació continua sortint amb el fons verd
  await peca(page, 'Resum').tap(); await page.getByRole('radio', { name: 'Publicació', exact: true }).tap(); i = await baixa(page); expect(i.plens).toBe(1); await page.getByRole('radio', { name: 'Història', exact: true }).tap(); i = await baixa(page); expect(i.nom).toMatch(/^rius-golf-\d{4}-\d\d-\d\d-resum\.png$/);
  await page.getByRole('radio', { name: 'Publicació', exact: true }).tap(); await page.getByRole('radio', { name: 'Transparent' }).tap();
  for (const [pl, fm, w, h] of [['Resum', 'Història', 1080, 1920], ['Estadístiques', 'Publicació', 1080, 1350], ['Evolució', 'Quadrat', 1080, 1080], ['Moments', 'Història', 1080, 1920], ['Recorregut', 'Publicació', 1080, 1350], ['Adhesiu', 'Quadrat', 1080, 1080]] as const) {
    await peca(page, pl).tap(); await page.getByRole('radio', { name: fm, exact: true }).tap(); i = await baixa(page);
    expect([i.w, i.h], pl).toEqual([w, h]); expect(i.vores, pl).toEqual([0, 0, 0, 0]); expect(i.buits, pl).toBeGreaterThan(0.4); expect(i.clars, pl).toBeGreaterThan(500);
  }
  // El fitxer és exactament el que es veu
  const [f] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixa PNG' }).tap()]), d = readFileSync((await f.path())!).toString('base64');
  expect(await page.locator('.previa canvas').evaluate(async (c: HTMLCanvasElement, q) => { const im = new Image(); im.src = `data:image/png;base64,${q}`; await im.decode(); const o = document.createElement('canvas'); o.width = im.width; o.height = im.height; const x = o.getContext('2d')!; x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, o.width, o.height).data, b = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 3 && (i % 4 === 3 || a[i | 3]! > 200)) m++; return m; }, d)).toBe(0);
  await page.getByRole('radio', { name: 'Text negre' }).tap(); const n = await baixa(page); expect(n.foscos).toBeGreaterThan(500); expect(n.vores).toEqual([0, 0, 0, 0]);
  // A l'adhesiu, treure una xifra canvia la imatge
  const abans = n.plens; await page.getByRole('switch', { name: 'Forats jugats' }).click(); await expect.poll(async () => (await baixa(page)).plens).toBeLessThan(abans);
  // Amb una foto pròpia: queda a sota i no surt del telèfon
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d')!; x.fillStyle = '#c03020'; x.fillRect(0, 0, 900, 600); return c.toDataURL('image/png').split(',')[1]!; }), fora: string[] = []; page.on('request', (q) => { if (q.method() !== 'GET') fora.push(q.url()); });
  await peca(page, 'Resum').tap(); await page.locator('.boto-foto input').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await expect(page.getByRole('radio', { name: 'Foto', exact: true })).toHaveAttribute('aria-checked', 'true'); i = await baixa(page); expect(i.plens).toBe(1);
  expect(await page.locator('.previa canvas').evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(c.width - 6, c.height >> 1, 1, 1).data; return d[0]! > d[1]! * 1.6; })).toBe(true); expect(fora).toEqual([]);
});

test('compartir: copiar una història deixa al porta-retalls un PNG transparent', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Només Chromium deixa llegir el porta-retalls a les proves');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await simulaXarxa(page); await configura(page); await rondaFeta(page, 'fontanals'); await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await llest(page);
  await expect(page.getByRole('button', { name: 'Copia' })).toHaveClass(/fort/); await page.getByRole('button', { name: 'Copia' }).tap(); await expect(page.getByText(/Imatge copiada/)).toBeVisible();
  expect(await page.evaluate(async () => { const [it] = await navigator.clipboard.read(), b = await it!.getType('image/png'), im = await createImageBitmap(b), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0); return [b.type, im.width, im.height, x.getImageData(0, 0, 1, 1).data[3]]; })).toEqual(['image/png', 1080, 1920, 0]);
});

test('compartir: la comparativa surt quan hi ha rondes per comparar', async ({ page }) => {
  await simulaXarxa(page); await configura(page); const id = await rondaFeta(page, 'fontanals');
  await page.evaluate(async (id) => { const bd = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('albatros'); q.onsuccess = () => ok(q.result); }), t = bd.transaction('rondes', 'readwrite'), R = t.objectStore('rondes'), r = await new Promise<any>((ok) => { const q = R.get(id); q.onsuccess = () => ok(q.result); }); for (const k of [1, 2]) R.put({ ...r, id: `${id}-${k}`, data: new Date(Date.now() - k * 9 * 864e5).toISOString(), resultatsPerForat: r.resultatsPerForat.map((x: any, i: number) => ({ ...x, cops: x.cops + (i < k * 2 ? 1 : 0) })) }); await new Promise((ok) => { t.oncomplete = ok; }); bd.close(); }, id);
  await page.reload(); await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await peca(page, 'Comparativa').tap(); const i = await baixa(page); expect(i.vores).toEqual([0, 0, 0, 0]); expect(i.nom).toContain('comparativa');
});

test('compartir: sense camí ni forats situats no s\'inventa res', async ({ page }) => {
  await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar'); await page.getByRole('button', { name: '4 Par' }).tap(); await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
  await page.evaluate(async () => { const bd = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('albatros'); q.onsuccess = () => ok(q.result); }), t = bd.transaction('rondes', 'readwrite').objectStore('rondes'), L = await new Promise<any[]>((ok) => { const q = t.getAll(); q.onsuccess = () => ok(q.result); }); for (const r of L) { r.copia.recorregut.forats.forEach((f: any) => { f.posicions = null; }); t.put(r); } await new Promise((ok) => setTimeout(ok, 200)); bd.close(); }); await page.reload();
  await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await llest(page); await expect(peca(page, 'Resum')).toBeVisible(); await expect(peca(page, 'Recorregut')).toHaveCount(0); await expect(page.getByRole('radio', { name: 'Foto aèria' })).toHaveCount(0);
  await peca(page, 'Adhesiu').tap(); await expect(page.getByRole('switch', { name: 'Distància' })).toHaveCount(0); await expect(page.locator('.fila', { hasText: 'Distància' })).toContainText('No disponible');
});

test('compartir: foto aèria i forat en 3D amb els cops marcats, també apaïsats', async ({ page }) => {
  test.setTimeout(240_000); await simulaXarxa(page); await configura(page); await rondaFeta(page, 'fontanals'); await page.getByRole('button', { name: 'Comparteix', exact: true }).tap(); await llest(page);
  await page.getByRole('radio', { name: 'Foto aèria' }).tap(); await page.getByRole('radio', { name: 'Apaïsat' }).tap(); let i = await baixa(page); expect([i.w, i.h]).toEqual([1920, 1080]); expect(i.plens).toBe(1);
  const tresD = page.getByRole('radio', { name: 'Forat en 3D' }); if (!(await tresD.count())) return; // Sense targeta gràfica no s'ofereix
  await tresD.tap(); await expect(page.locator('.previa canvas')).toHaveAttribute('data-estat', /llest|error/, { timeout: 150_000 }); await expect(page.locator('.previa canvas')).toHaveAttribute('data-plantilla', 'forat3d'); await llest(page); await page.getByRole('radio', { name: 'Quadrat' }).tap(); i = await baixa(page); expect([i.w, i.h]).toEqual([1080, 1080]); expect(i.plens).toBe(1);
});

test('forat en 3D: hi surten els cops marcats i cap de simulat', async ({ page }) => {
  test.setTimeout(180_000); await simulaXarxa(page); await configura(page); const id = await rondaFeta(page, 'fontanals'); await page.goto(`./#/ronda/${id}/joc`); await expect(page.locator('.forat-num')).toBeVisible();
  for (let k = 0; k < 20 && (await page.locator('.forat-num').textContent()) !== '2'; k++) await page.getByRole('button', { name: /Forat (següent|anterior)/ }).last().tap();
  await page.getByRole('button', { name: /Mapa/ }).first().tap(); await page.getByRole('radio', { name: '3D' }).tap(); const c = page.locator('.tres-d'); await expect(c).toHaveClass(/llest/, { timeout: 90_000 }); await expect(c).toHaveAttribute('data-traces', 'fet', { timeout: 60_000 }); await expect(c).toHaveAttribute('data-marcats', '2'); await expect(page.getByText(/Vol previst/)).toHaveCount(0); await expect(page.getByRole('button', { name: 'Torna a veure els cops' })).toBeVisible();
});

test('forat en 3D: un dit desplaça, dos apropen i dos en paral·lel inclinen', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium'); test.setTimeout(400_000); await simulaXarxa(page); await configura(page); await comencaRonda(page, 'fontanals'); await page.getByRole('button', { name: /Mapa/ }).first().tap(); await page.getByRole('radio', { name: '3D' }).tap(); const c = page.locator('.tres-d'); await expect(c).toHaveClass(/llest/, { timeout: 120_000 });
  test.skip(!(await page.evaluate(() => 'camProva' in window)), 'La càmera només es pot llegir a la versió de proves');
  // Amb els dits: un desplaça sense girar, dos apropen, i en desplaçar-los junts la càmera s'inclina
  const cd = await page.context().newCDPSession(page), q = (await c.locator('canvas').first().boundingBox())!, x = q.x + q.width / 2, y = q.y + q.height * 0.55;
  const cam = async () => { let a = ''; for (let i = 0; i < 60; i++) { await page.waitForTimeout(250); const v = await page.evaluate(() => { const k = (window as unknown as { camProva: { position: { x: number; y: number; z: number }; getWorldDirection(v: unknown): unknown; matrixWorld: { elements: number[] } } }).camProva, m = k.matrixWorld.elements; return JSON.stringify([k.position.x, k.position.y, k.position.z, Math.atan2(-m[8]!, -m[10]!), Math.asin(-m[9]!)].map((n) => Math.round(n * 1e3) / 1e3)); }); if (v === a) break; a = v; } return JSON.parse(a) as number[]; };
  const v0 = await cam(); await dits(cd, (u) => [[x + 60 * u, y + 20 * u]]); const v1 = await cam(); expect(Math.hypot(v1[0]! - v0[0]!, v1[2]! - v0[2]!)).toBeGreaterThan(1); expect(v1[3]).toBeCloseTo(v0[3]!, 1); expect(v1[4]).toBeCloseTo(v0[4]!, 1);
  await dits(cd, (u) => [[x - 40 - 50 * u, y], [x + 40 + 50 * u, y]]); const v2 = await cam(); expect(v2[1]).toBeLessThan(v1[1]! * 0.8); expect(v2[4]).toBeCloseTo(v1[4]!, 1);
  await dits(cd, (u) => [[x - 45, y + 70 - 110 * u], [x + 45, y + 70 - 110 * u]]); const v3 = await cam(); expect(Math.abs(v3[4]! - v2[4]!)).toBeGreaterThan(0.1);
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
