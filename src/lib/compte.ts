import Dexie from 'dexie';
import { useSyncExternalStore } from 'react';
import { CONFIG } from '../firebase.config';
import { Bd, bd, desaVideo } from './bd';
import { tr } from './i18n';
import { BD_CONVIDAT, clauUsuari, desaSessio, nomBd, sessio, type Sessio } from './sessio';
import { passaDades, pendents, sincronitza, teDades } from './sincro';

export const comptesActius = __PROVES__ || CONFIG !== null;
const nuvol = () => import('./nuvol');

export type EstatSinc = 'convidat' | 'sincronitzant' | 'al_dia' | 'pendent' | 'sense_xarxa' | 'cal_entrar' | 'error';
let estat: { e: EstatSinc; quan: string | null } = { e: sessio ? 'pendent' : 'convidat', quan: null };
const oients = new Set<() => void>();
const posa = (e: EstatSinc, quan = estat.quan) => { estat = { e, quan }; oients.forEach((f) => f()); };
export const useEstatSinc = () => useSyncExternalStore((f) => { oients.add(f); return () => oients.delete(f); }, () => estat);
export const TEXT_ESTAT = (e: EstatSinc): string => ({
  convidat: tr`Sense compte`, sincronitzant: tr`Sincronitzant…`, al_dia: tr`Al dia`, pendent: tr`Canvis per pujar`, sense_xarxa: tr`Sense connexió. Es pujarà després`, cal_entrar: tr`Cal tornar a entrar`, error: tr`No s'ha pogut sincronitzar`,
})[e];

let fent: Promise<void> | null = null, altra = false;
const DIA = 864e5;
/** Mai llança: qualsevol error queda a l'estat i es torna a provar. L'app no l'espera mai. */
export function sincronitzaAra(complet = false): Promise<void> {
  if (!sessio || !comptesActius) return Promise.resolve();
  if (fent) { altra = true; return fent; }
  fent = (async () => {
    if (!navigator.onLine) { posa('sense_xarxa'); return; }
    posa('sincronitzant');
    try {
      const n = await nuvol();
      if ((await n.usuariActual())?.uid !== sessio.uid) { posa('cal_entrar'); return; }
      const clau = clauUsuari('sinc-completa');
      const tot = complet || Date.now() - Number(localStorage.getItem(clau) ?? 0) > DIA;
      const r = await sincronitza(bd, n.remot(sessio.uid), { complet: tot });
      if (tot) localStorage.setItem(clau, String(Date.now()));
      if (r.rondes.length) dispatchEvent(new CustomEvent('ronda-remota', { detail: r.rondes }));
      posa('al_dia', new Date().toISOString());
    } catch (e) {
      console.warn('Sincronització:', e);
      // Compte esborrat o contrasenya canviada des d'un altre aparell
      if (/^auth\/(user-|invalid-user|requires)/.test(String((e as { code?: string }).code))) { posa('cal_entrar'); return; }
      posa(navigator.onLine ? 'error' : 'sense_xarxa');
    }
  })().finally(() => { fent = null; if (altra) { altra = false; programa(); } });
  return fent;
}
let rellotge: ReturnType<typeof setTimeout> | undefined;
function programa(ms = 3000) { clearTimeout(rellotge); rellotge = setTimeout(() => void sincronitzaAra(), ms); }

/** Un sol cop, en arrencar amb compte. */
export function vigilaCanvis() {
  if (!sessio || !comptesActius) return;
  Dexie.on('storagemutated', (parts) => {
    const seves = Object.keys(parts).filter((k) => k.startsWith(`idb://${bd.name}/`) && !/^\/(sinc|meteo|rastres|directes|retrats)\//.test(k.slice(`idb://${bd.name}`.length)));
    if (!seves.length || fent) { if (seves.length) altra = true; return; }
    posa(navigator.onLine ? 'pendent' : 'sense_xarxa');
    programa();
  });
  addEventListener('online', () => programa(500));
  addEventListener('offline', () => posa('sense_xarxa'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) programa(300); else if (estat.e === 'pendent') void sincronitzaAra(); });
  setInterval(() => { if (!document.hidden && navigator.onLine) void sincronitzaAra(); }, 60_000);
  programa(200);
}

export const hiHaDadesConvidat = async () => { if (!(await Dexie.exists(BD_CONVIDAT))) return false; const g = new Bd(BD_CONVIDAT); try { return await teDades(g); } finally { g.close(); } };

/** Entra o es registra, deixa la base de dades del compte a punt i recarrega l'app amb aquest usuari. */
export async function obreCompte(mode: 'entra' | 'registra', correu: string, clau: string, ambDades: boolean) {
  const n = await nuvol();
  const u = await n[mode](correu.trim(), clau);
  await preparaCompte(u, ambDades, mode === 'registra');
}
async function preparaCompte(u: Sessio, ambDades: boolean, nou: boolean) {
  const n = await nuvol(), r = n.remot(u.uid);
  const seva = new Bd(nomBd(u.uid));
  try {
    // En un compte que ja existia cal baixar abans de crear res: si falla, no s'entra a mitges
    if (!nou) await sincronitza(seva, r, { complet: true });
    if (ambDades) {
      const g = new Bd(BD_CONVIDAT);
      try {
        await passaDades(g, seva);
        let videosBe = true; // si no hi caben, el convidat no es buida
        for (const v of await g.videos.toArray()) await (v.blob instanceof Blob ? desaVideo(seva, v, v.blob) : seva.videos.put(v)).catch(() => { videosBe = false; });
        // El recorregut caminat i l'estat de les partides en directe no van al núvol del compte: es mouen a mà
        await seva.rastres.bulkPut(await g.rastres.toArray()); await seva.directes.bulkPut(await g.directes.toArray());
        const x = await sincronitza(seva, r).then(() => pendents(seva)).catch(() => null);
        // El convidat només es buida quan tot és al núvol
        if (x && !x.length && videosBe) { await g.transaction('rw', g.tables, async () => { for (const t of g.tables) await t.clear(); }); localStorage.removeItem('ronda-pendent'); }
      } finally { g.close(); }
    }
  } finally { seva.close(); }
  desaSessio(u);
  recarrega();
}
const recarrega = () => { location.hash = '#/'; location.reload(); };

/** Quants canvis queden per pujar; -1 si no s'ha pogut comprovar. */
export async function canvisSensePujar(): Promise<number> {
  return amb(8000, sincronitzaAra().then(() => pendents(bd)).then((p) => p.length), -1);
}
/** Tancar la sessió no pot quedar mai esperant la xarxa o la base de dades. */
const amb = <T,>(ms: number, p: Promise<T>, siNo: T): Promise<T> => Promise.race([p.catch(() => siNo), new Promise<T>((r) => setTimeout(() => r(siNo), ms))]);
export async function tancaCompte() {
  // Si no es pot comprovar, les dades es queden al telèfon: mai s'esborra res que podria no haver pujat
  const queden = await amb(5000, pendents(bd).then((p) => p.length > 0), true);
  await amb(5000, nuvol().then((n) => n.surt()), undefined);
  if (!queden) await amb(5000, esborraLocal(), undefined);
  desaSessio(null);
  recarrega();
}
async function esborraLocal(ambVideos = false) {
  const nom = bd.name;
  // Els vídeos del coach no són al núvol: en tancar la sessió es queden a la base de dades d'aquest usuari, que ningú més no obre
  if (!ambVideos && (await bd.videos.count())) { await bd.transaction('rw', bd.tables, async () => { for (const t of bd.tables) if (t.name !== 'videos') await t.clear(); }); bd.close(); }
  else { bd.close(); await Dexie.delete(nom); }
  for (const k of ['ronda-pendent', 'mesura', 'ultima-ubicacio', 'sinc-completa']) localStorage.removeItem(clauUsuari(k));
}
export async function tornaAEntrar(clau: string) {
  const u = await (await nuvol()).entra(sessio!.correu, clau);
  if (u.uid !== sessio!.uid) throw new Error('auth/user-mismatch');
  await sincronitzaAra(true);
}
export async function esborraCompte(clau: string) {
  await (await nuvol()).esborraCompte(clau);
  await esborraLocal(true);
  desaSessio(null);
  recarrega();
}
export const recuperaClau = async (correu: string) => (await nuvol()).recupera(correu.trim());

export function textErrorCompte(e: unknown): string {
  const c = String((e as { code?: string }).code ?? (e as Error).message ?? '');
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return tr`El correu o la contrasenya no són correctes.`;
  if (/email-already-in-use/.test(c)) return tr`Ja hi ha un compte amb aquest correu. Prova d'entrar.`;
  if (/weak-password|password-does-not-meet/.test(c)) return tr`La contrasenya és massa curta. Posa'n una de 8 caràcters o més.`;
  if (/invalid-email|missing-email/.test(c)) return tr`Aquest correu no és vàlid.`;
  if (/too-many-requests/.test(c)) return tr`Massa intents. Espera uns minuts i torna-ho a provar.`;
  if (/network-request-failed|unavailable|Failed to fetch|Load failed/i.test(c) || !navigator.onLine) return tr`No hi ha connexió. Per entrar cal internet; per jugar, no.`;
  if (/requires-recent-login|token-expired|user-mismatch/.test(c)) return tr`La sessió ha caducat. Torna a entrar amb el teu correu.`;
  if (/resource-exhausted|quota/.test(c)) return tr`El servei ha arribat al límit gratuït d'avui. Les dades continuen al telèfon.`;
  return tr`No s'ha pogut completar. Torna-ho a provar d'aquí a una estona.`;
}
