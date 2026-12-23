import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { acaba, configura, sensePerdua, simulaXarxa } from './ajuda';

// Partides en directe contra l'emulador oficial de Firestore, amb les mateixes regles que es publiquen. Cada jugador és un telèfon diferent
const telefon = async (c: BrowserContext, nom: string, geo?: { latitude: number; longitude: number }) => {
  const cx = await c.browser()!.newContext({ baseURL: 'http://localhost:4173/albatros/', viewport: { width: 393, height: 659 }, hasTouch: true, locale: 'ca-ES', timezoneId: 'Europe/Madrid', ...(geo ? { geolocation: { ...geo, accuracy: 6 }, permissions: ['geolocation'] } : {}) }), p = await cx.newPage();
  await simulaXarxa(p); await configura(p); if (nom !== 'Pau') { await p.goto('./#/ajustos'); await p.getByLabel('Nom').fill(nom); await p.getByLabel('Nom').blur(); await p.waitForTimeout(300); } return p;
};
const crea = async (p: Page, camp = 'terramar') => {
  await p.goto(`./#/jugar?camp=${camp}`); await p.getByRole('radio', { name: 'Amb més jugadors' }).tap(); await p.getByRole('switch', { name: 'Cadascú amb el seu mòbil' }).check(); await p.getByRole('button', { name: 'Començar ronda' }).tap();
  await expect(p.getByRole('heading', { name: 'Activitat' })).toBeVisible({ timeout: 15_000 }); return (await p.locator('.codi-viu b').innerText()).replace(' ', '');
};
const uneix = async (p: Page, codi: string) => { await p.goto('./#/directe'); await p.getByLabel('Codi de la partida').fill(codi); await p.getByRole('button', { name: 'Busca la partida' }).tap(); await p.getByRole('button', { name: "Hi jugo, uneix-m'hi" }).tap(); await expect(p.locator('.forat-num')).toHaveText('1', { timeout: 15_000 }).catch(async (e) => { throw new Error(`${e.message}\nPANTALLA: ${(await p.locator('main').innerText()).slice(0, 500)}`); }); };
const joc = async (p: Page) => { await p.getByRole('button', { name: 'Enrere' }).first().tap(); await expect(p.locator('.forat-num')).toBeVisible(); };
const posa = (p: Page, cops: number) => p.locator('.resultats button').filter({ has: p.locator(`b:text-is("${cops}")`) }).tap();
const acompanyant = (p: Page, nom: string) => p.getByRole('group', { name: `Cops de ${nom}` }).locator('.valor');

test('dos telèfons a la mateixa partida: els resultats arriben sols als dos costats i a qui mira', async ({ context }) => {
  test.setTimeout(120_000); const a = await telefon(context, 'Anna'), b = await telefon(context, 'Biel'), codi = await crea(a);
  await uneix(b, codi); await expect(a.locator('.fila', { hasText: 'Biel' }).first()).toBeVisible({ timeout: 15_000 });
  await joc(a); await posa(a, 4); await expect(acompanyant(b, 'Anna')).toHaveText('4', { timeout: 15_000 });
  await posa(b, 5); await expect(acompanyant(a, 'Biel')).toHaveText('5', { timeout: 15_000 });
  // Els punts i la posició surten a la tira de la targeta
  await expect(a.locator('.tira-viva')).toContainText('En directe'); await expect(a.locator('.tira-viva')).toContainText('Posició 1 de 2');
  // L'enllaç es pot obrir sense tenir res configurat, i no ensenya cap posició
  const cx = await context.browser()!.newContext({ baseURL: 'http://localhost:4173/albatros/', viewport: { width: 393, height: 659 }, locale: 'ca-ES' }), m = await cx.newPage(); await m.goto(`./#/directe/${codi}`);
  await expect(m.locator('.fila', { hasText: 'Anna' })).toContainText('1 forat, 4 cops', { timeout: 15_000 }); await a.getByRole('button', { name: 'Forat següent' }).tap(); await posa(a, 3);
  await expect(m.locator('.fila', { hasText: 'Anna' })).toContainText('2 forats, 7 cops', { timeout: 15_000 }); expect(await sensePerdua(m)).toBeLessThanOrEqual(0);
  // La ronda acabada conserva els resultats de tothom
  await a.getByRole('button', { name: 'Opcions de la ronda' }).tap(); await a.getByRole('button', { name: /^Desa i acaba la partida/ }).tap(); await acaba(a); await expect(a.locator('table').first()).toContainText('Biel');
  for (const p of [a, b, m]) await p.context().close();
});

test('un tall de xarxa no perd res: es continua jugant i es puja sol en tornar', async ({ context }) => {
  test.setTimeout(150_000); const a = await telefon(context, 'Anna'), b = await telefon(context, 'Biel'), codi = await crea(a); await uneix(b, codi); await joc(a); await posa(a, 4); await expect(acompanyant(b, 'Anna')).toHaveText('4', { timeout: 15_000 }); await a.waitForTimeout(1500);
  await a.context().setOffline(true); await a.evaluate(() => dispatchEvent(new Event('offline')));
  await expect(a.locator('.tira-viva')).toContainText('Sense connexió', { timeout: 20_000 });
  for (const c of [5, 3, 6]) { await a.getByRole('button', { name: 'Forat següent' }).tap(); await posa(a, c); await expect(a.locator('.resultats [aria-pressed="true"]')).toBeVisible(); }
  await expect(a.locator('.tira-viva')).toContainText('3 per pujar'); await posa(b, 5);
  await a.context().setOffline(false); await a.evaluate(() => dispatchEvent(new Event('online')));
  await expect(a.locator('.tira-viva')).toContainText('En directe', { timeout: 60_000 });
  await b.getByRole('button', { name: /^Forat \d+ de/ }).tap(); await expect(b.getByRole('dialog')).toBeVisible();
  await expect.poll(async () => { const t = b.getByRole('dialog').locator('tbody tr'); return [await t.nth(1).innerText(), await t.nth(2).innerText(), await t.nth(3).innerText()].map((x) => x.replace(/\s+/g, ' ')).join('|'); }, { timeout: 60_000 }).toMatch(/^2 \d+ \d+ 5.*\|3 \d+ \d+ 3.*\|4 \d+ \d+ 6/);
  await a.getByRole('button', { name: /^Forat \d+ de/ }).tap(); await a.locator('.graella-forats button').first().tap(); await expect(acompanyant(a, 'Biel')).toHaveText('5', { timeout: 15_000 });
  for (const p of [a, b]) await p.context().close();
});

test('si dos apunten coses diferents al mateix forat, es pregunta i tots dos acaben igual', async ({ context }) => {
  test.setTimeout(150_000); const a = await telefon(context, 'Anna'), b = await telefon(context, 'Biel'), codi = await crea(a); await uneix(b, codi); await joc(a); await expect(acompanyant(a, 'Biel')).toBeVisible({ timeout: 15_000 });
  // L'Anna, sense cobertura, apunta el par a en Biel. En Biel mateix s'apunta un 6
  await a.context().setOffline(true); await a.evaluate(() => dispatchEvent(new Event('offline'))); await expect(a.locator('.tira-viva')).toContainText('Sense connexió', { timeout: 20_000 }); const par = await acompanyant(a, 'Biel').innerText(); await acompanyant(a, 'Biel').tap(); await posa(b, Number(par) + 2);
  await expect(b.locator('.tira-viva')).toContainText('En directe'); await b.waitForTimeout(3000);
  await a.context().setOffline(false); await a.evaluate(() => dispatchEvent(new Event('online')));
  const avis = a.locator('.avis-caixa', { hasText: 'el resultat de Biel no coincideix' }); await expect(avis).toContainText(`Biel hi ha apuntat ${Number(par) + 2}, i en aquest telèfon hi ha ${par}.`, { timeout: 60_000 }); await expect(acompanyant(a, 'Biel')).toHaveText(par);
  await expect(b.locator('.resultats [aria-pressed="true"] b')).toHaveText(String(Number(par) + 2)); await avis.getByRole('button', { name: `Val ${par}` }).tap(); await expect(avis).toBeHidden();
  await expect(b.locator('.resultats [aria-pressed="true"] b')).toHaveText(par, { timeout: 20_000 });
  for (const p of [a, b]) await p.context().close();
});

test('organitzar: afegir algú sense mòbil, treure un jugador i deixar la partida', async ({ context }) => {
  test.setTimeout(150_000); const a = await telefon(context, 'Anna'), b = await telefon(context, 'Biel'), codi = await crea(a); await uneix(b, codi); const l = a.locator('.grup', { has: a.getByRole('heading', { name: 'Jugadors' }) }); await expect(l).toContainText('Biel', { timeout: 15_000 });
  await a.getByRole('button', { name: /^Afegeix algú sense mòbil/ }).tap(); const d = a.getByRole('dialog'); await d.getByLabel('Nom').fill('Carla'); await d.getByRole('button', { name: /^Desa/ }).tap(); await expect(l).toContainText('Carla', { timeout: 15_000 });
  // En Biel apunta els cops de la Carla, i l'Anna els veu
  await expect(acompanyant(b, 'Carla')).toBeVisible({ timeout: 15_000 }); await acompanyant(b, 'Carla').tap(); await expect(a.locator('.fila', { hasText: 'Carla' }).first()).toContainText('1 forat,', { timeout: 15_000 });
  await l.getByRole('button', { name: /^Biel/ }).tap(); await a.getByRole('dialog').getByRole('button', { name: 'Treu-lo de la partida' }).tap(); await expect(l).not.toContainText('Biel', { timeout: 15_000 });
  await b.locator('.tira-viva').tap(); await expect(b.getByText('Ja no ets en aquesta partida compartida.')).toBeVisible({ timeout: 15_000 }); await b.getByRole('button', { name: 'Entesos' }).tap(); await expect(b.locator('.codi-viu')).toBeHidden();
  await b.goto('./#/directe'); await b.goto(`./#/directe/${codi}`); await b.getByRole('button', { name: "Hi jugo, uneix-m'hi" }).tap(); await expect(b.getByText("Qui organitza la partida t'ha tret.")).toBeVisible({ timeout: 15_000 });
  await a.getByRole('button', { name: /^Esborra-la del servidor/ }).tap(); await a.getByRole('alertdialog').getByRole('button', { name: 'Esborra-la' }).tap(); await expect(a.locator('.codi-viu')).toBeHidden({ timeout: 15_000 });
  await b.goto('./#/directe'); await b.goto(`./#/directe/${codi}`); await expect(b.getByText('No hi ha cap partida amb aquest codi')).toBeVisible({ timeout: 20_000 });
  for (const p of [a, b]) await p.context().close();
});

test('la posició només es comparteix si s\'activa, i s\'esborra en apagar-ho', async ({ context }) => {
  test.setTimeout(150_000); const G = { latitude: 41.2352, longitude: 1.7779 }, a = await telefon(context, 'Anna', G), b = await telefon(context, 'Biel'), codi = await crea(a); await uneix(b, codi); await joc(a);
  await a.evaluate(() => localStorage.setItem('gps', '1')); await a.reload(); await expect(a.getByText(/GPS ±/)).toBeVisible({ timeout: 20_000 }); await b.locator('.tira-viva').tap(); await expect(b.locator('.fila', { hasText: 'Anna' }).first()).toContainText('Connectat', { timeout: 20_000 }); await expect(b.locator('.jugador-mapa')).toHaveCount(0);
  await a.locator('.tira-viva').tap(); await a.getByRole('switch', { name: 'Comparteix la meva posició' }).click(); await expect(a.getByRole('switch', { name: 'Comparteix la meva posició' })).toBeChecked(); await joc(a); await a.context().setGeolocation({ ...G, latitude: G.latitude + 0.0004, accuracy: 6 });
  await expect(b.locator('.jugador-mapa')).toHaveCount(1, { timeout: 90_000 }); await a.locator('.tira-viva').tap(); await a.getByRole('switch', { name: 'Comparteix la meva posició' }).click(); await expect(a.getByRole('switch', { name: 'Comparteix la meva posició' })).not.toBeChecked(); await expect(b.locator('.jugador-mapa')).toHaveCount(0, { timeout: 40_000 });
  for (const p of [a, b]) await p.context().close();
});
