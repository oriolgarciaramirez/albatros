import { expect, test, type Page } from '@playwright/test';
import { acaba, comencaRonda, configura, obreOpcions, sensePerdua, simulaXarxa } from './ajuda';

/** Parteix d'una ronda real de l'app i en fa cinc de semblants, amb resultats i cops diferents. */
async function historial(page: Page) {
  await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar'); await page.locator('.resultats .par').tap(); await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
  await page.evaluate(async () => {
    const nom = (await indexedDB.databases()).map((x) => x.name!).find((x) => /albatros|golf/i.test(x))!, bd = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open(nom); q.onsuccess = () => ok(q.result); });
    const t = bd.transaction(['rondes', 'pals'], 'readwrite'), s = t.objectStore('rondes'), tot = <T,>(q: IDBRequest<T>) => new Promise<T>((ok) => { q.onsuccess = () => ok(q.result); }), [r] = await tot(s.getAll()) as [any], pal = (await tot(t.objectStore('pals').getAll()) as { id: string; tipus: string }[]).find((p) => p.tipus === 'driver')!;
    const jo = r.jugadors[0].id, fs = r.copia.recorregut.forats;
    for (let k = 0; k < 5; k++) s.put({ ...r, id: `h${k}`, data: new Date(Date.now() - (5 - k) * 6 * 864e5).toISOString(), resultatsPerForat: fs.map((f: any, i: number) => ({ jugadorId: jo, numero: f.numero, cops: f.par + ((i * 3 + k) % 4) - (k > 2 ? 1 : 0), aixecada: false, putts: 2 - ((i + k) % 5 === 0 ? 1 : 0), carrer: f.par > 3 ? ['centre', 'esquerra', 'dreta'][(i + k) % 3] : null, girManual: null, bunker: null, penalitats: 0, palSortida: null })),
      cops: [1, 2, 3].map((n) => { const p = fs[n - 1].posicions, u = 0.5 + k * 0.03, final = { lat: p.tee.lat + (p.centre.lat - p.tee.lat) * u + (k - 2) * 0.00006, lng: p.tee.lng + (p.centre.lng - p.tee.lng) * u + (k - 2) * 0.0001 }; return { id: `${k}-${n}`, numeroForat: n, palId: pal.id, inici: p.tee, final, metres: 180 + k * 6, precisio: 5, quan: new Date().toISOString(), origen: 'gps' }; }) });
    await new Promise((ok) => { t.oncomplete = ok; }); bd.close();
  }); await page.reload();
}
test('estadístiques: compara rondes, forat a forat, mapa de cops i objectius', async ({ page }) => {
  await historial(page); const obre = async (nom: string) => { await page.goto('./#/estadistiques'); await page.getByRole('button', { name: nom, exact: true }).tap(); };
  await obre('Compara'); await page.getByLabel('A', { exact: true }).selectOption('h4'); await page.getByLabel('B', { exact: true }).selectOption('h0'); const cops = page.locator('.taula-compara [role="row"]', { hasText: 'Cops' }).first(); await expect(cops.locator('.guanya')).toHaveCount(1); await expect(page.locator('.forats-compara > div')).toHaveCount(19); expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
  await obre('Per forats'); await expect(page.locator('.barres-forat > div')).toHaveCount(18); await expect(page.getByText('El teu millor forat')).toBeVisible(); expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
  await obre('Mapa de cops'); await expect(page.locator('.mapa-caixa')).toHaveAttribute('data-cops', '15'); await page.getByLabel('Forat', { exact: true }).selectOption('2'); await expect(page.locator('.mapa-caixa')).toHaveAttribute('data-cops', '5');
  await obre('Objectius'); await page.getByRole('button', { name: 'Objectiu nou' }).tap(); await page.getByRole('dialog').getByRole('button', { name: "Desa l'objectiu" }).tap(); await expect(page.locator('.objectiu')).toContainText('Cops sobre el par'); await page.reload(); await expect(page.locator('.objectiu [role="progressbar"]')).toHaveAttribute('aria-valuenow', '0'); expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
});
test('activitat sense compte ni partida compartida: temps, progrés i cronologia', async ({ page }) => {
  const posa = (n: number) => page.locator('.resultats button').filter({ has: page.locator(`b:text-is("${n}")`) }).tap(); await simulaXarxa(page); await configura(page); await comencaRonda(page, 'terramar'); await posa(4); await page.getByRole('button', { name: 'Forat següent' }).tap(); await posa(5); await page.locator('.tira-viva').tap();
  await expect(page.getByRole('timer')).toHaveText(/^\d:\d\d:\d\d$/); await expect(page.getByRole('img', { name: '2 de 18 forats' })).toBeVisible(); await expect(page.locator('.cronologia li')).toHaveCount(3); expect(await sensePerdua(page)).toBeLessThanOrEqual(0);
  const t = await page.getByRole('timer').innerText(); await expect(page.getByRole('timer')).not.toHaveText(t);
  await page.getByRole('button', { name: 'Enrere' }).first().tap(); await obreOpcions(page); await page.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(page);
});
