import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import type { Camp, Perfil, Punt } from '../tipus';
import { bd, completaPerfil } from './bd';
import { tr } from './i18n';
import { clauUsuari } from './sessio';
import { carregaCamps } from './camps';
import { filtraGps, PRECISIO_BONA, type Lectura, type PosicioGps } from './cops';

export const usePerfil = (): Perfil | undefined => useLiveQuery(async () => { const p = await bd.perfil.get('jo'); return p && completaPerfil(p); });

/** Camps de l'app més els que ha creat l'usuari. */
export function useCamps(): { camps: Camp[] | null; error: boolean; reintenta: () => void } {
  const [fixos, setFixos] = useState<Camp[] | null>(null);
  const [error, setError] = useState(false);
  const [n, setN] = useState(0);
  const propis = useLiveQuery(() => bd.campsManuals.toArray());
  useEffect(() => { setError(false); carregaCamps().then(setFixos, () => setError(true)); }, [n]);
  return { camps: fixos && propis ? [...propis, ...fixos] : null, error, reintenta: () => setN(n + 1) };
}

export type EstatUbicacio = { punt: PosicioGps | null; error: 'denegat' | 'no_disponible' | null; buscant: boolean };
const BUIT: EstatUbicacio = { punt: null, error: null, buscant: false };
export const CADUCA_GPS = 10_000;
/** GPS en viu. S'atura quan `actiu` és fals i quan l'app deixa de ser visible. */
export function useGps(actiu: boolean): EstatUbicacio {
  const [e, setE] = useState<EstatUbicacio>(BUIT);
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => { const f = () => setVisible(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  useEffect(() => {
    if (!actiu) { setE(BUIT); return; }
    if (!visible) return;
    if (!('geolocation' in navigator)) { setE({ ...BUIT, error: 'no_disponible' }); return; }
    // En tornar a l'app, la posició d'abans ja no val: millor cap distància que una d'equivocada
    setE((x) => ({ punt: x.punt && Date.now() - x.punt.quan < CADUCA_GPS ? x.punt : null, buscant: true, error: null }));
    const id = navigator.geolocation.watchPosition(
      (p) => setE((x) => ({ punt: filtraGps(x.punt, { lat: p.coords.latitude, lng: p.coords.longitude, precisio: p.coords.accuracy, quan: Date.now() }), error: null, buscant: false })),
      (err) => setE((x) => ({ punt: err.code === 1 ? null : x.punt, error: err.code === 1 ? 'denegat' : 'no_disponible', buscant: err.code !== 1 })),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [actiu, visible]);
  return e;
}

export type ErrorGps = 'denegat' | 'temps' | 'no_disponible';
/**
 * Una posició d'ara mateix, mai de la memòria. Acaba quan n'arriba una de prou precisa; si s'esgota el temps, dona la millor
 * de les noves, i qui la demana decideix què en fa. Si no n'ha arribat cap, falla amb el motiu.
 */
export function posicioNova(bona = PRECISIO_BONA, espera = 8000): Promise<Lectura> {
  return new Promise((ok, no) => {
    if (!('geolocation' in navigator)) { no(new Error('no_disponible' satisfies ErrorGps)); return; }
    const comenca = Date.now();
    let millor: Lectura | null = null, motiu: ErrorGps = 'temps', fet = false, id = -1;
    const acaba = (error?: ErrorGps) => {
      if (fet) return;
      fet = true; clearTimeout(limit); navigator.geolocation.clearWatch(id);
      if (millor && error !== 'denegat') ok(millor); else no(new Error(error ?? motiu));
    };
    const limit = setTimeout(() => acaba(), espera);
    id = navigator.geolocation.watchPosition((p) => {
      const { latitude: lat, longitude: lng, accuracy: precisio } = p.coords;
      // Safari de vegades dona primer l'última que tenia, encara que se li demani una de nova
      if (![lat, lng, precisio].every(Number.isFinite) || (p.timestamp > comenca - 864e5 && p.timestamp < comenca - 2000)) return;
      if (!millor || precisio <= millor.precisio) millor = { lat, lng, precisio, quan: Date.now() };
      if (precisio <= bona) acaba();
    }, (e) => { if (e.code === 1) acaba('denegat'); else motiu = e.code === 3 ? 'temps' : 'no_disponible'; }, { enableHighAccuracy: true, maximumAge: 0, timeout: espera });
    if (fet) navigator.geolocation.clearWatch(id);
  });
}

// Es desa al telèfon perquè Inici sàpiga quin camp preferit és més a prop sense demanar res
const llegeixUltima = (): Punt | null => { try { const p = JSON.parse(localStorage.getItem(clauUsuari('ultima-ubicacio')) ?? 'null'); return typeof p?.lat === 'number' && typeof p?.lng === 'number' ? p : null; } catch { return null; } };
let ultima: Punt | null = llegeixUltima();
export const ultimaUbicacio = () => ultima;
export function ubicacioPuntual(): Promise<Punt> {
  return new Promise((ok, no) => {
    if (!('geolocation' in navigator)) { no(new Error('no_disponible')); return; }
    navigator.geolocation.getCurrentPosition((p) => { ultima = { lat: p.coords.latitude, lng: p.coords.longitude }; try { localStorage.setItem(clauUsuari('ultima-ubicacio'), JSON.stringify(ultima)); } catch { /* mode privat */ } ok(ultima); }, (e) => no(new Error(e.code === 1 ? 'denegat' : 'no_disponible')), { enableHighAccuracy: false, maximumAge: 300000, timeout: 15000 });
  });
}
export const textErrorUbicacio = (e: string) => e === 'denegat'
  ? tr`No tens activat el permís d'ubicació. Obre Configuració, Privacitat i seguretat, Localització, i permet-la per a Riu's Golf o per als llocs web de Safari.`
  : e === 'temps' ? tr`El GPS ha trigat massa a respondre. Queda't quiet a cel obert i torna-ho a provar.`
  : tr`No s'ha pogut obtenir la ubicació. Surt a cel obert i torna-ho a provar.`;

/** Pantalla encesa durant el joc. El sistema allibera el bloqueig en amagar l'app, i es torna a demanar en tornar. */
export function usePantallaEncesa(actiu: boolean): 'actiu' | 'inactiu' | 'no_disponible' {
  const [e, setE] = useState<'actiu' | 'inactiu' | 'no_disponible'>('inactiu');
  useEffect(() => {
    if (!actiu) { setE('inactiu'); return; }
    if (!('wakeLock' in navigator)) { setE('no_disponible'); return; }
    let s: WakeLockSentinel | null = null, mort = false;
    const demana = async () => {
      if (document.hidden || (s && !s.released)) return;
      try {
        const nou = await navigator.wakeLock.request('screen');
        if (mort) { void nou.release(); return; }
        s = nou; setE('actiu');
        nou.addEventListener('release', () => !mort && setE('inactiu'));
      } catch { if (!mort) setE('inactiu'); }
    };
    void demana();
    const v = () => void demana();
    document.addEventListener('visibilitychange', v);
    return () => { mort = true; document.removeEventListener('visibilitychange', v); void s?.release(); };
  }, [actiu]);
  return e;
}

export function useConnexio() {
  const [c, setC] = useState(navigator.onLine);
  useEffect(() => { const f = () => setC(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []);
  return c;
}
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const esIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** `torna`: si iOS ja no accepta el toc original perquè preparar el fitxer ha trigat, en demana un de nou. */
export async function comparteixFitxer(fitxer: File, titol: string, torna?: () => Promise<boolean>): Promise<'compartit' | 'baixat' | 'cancel·lat'> {
  if (navigator.canShare?.({ files: [fitxer] })) {
    for (let k = 0; k < 2; k++) {
      try { await navigator.share({ files: [fitxer], title: titol }); return 'compartit'; }
      catch (e) {
        const n = (e as DOMException).name;
        if (n === 'AbortError') return 'cancel·lat';
        if (n !== 'NotAllowedError' || k || !torna) break;
        if (!(await torna())) return 'cancel·lat';
      }
    }
  }
  baixaFitxer(fitxer); return 'baixat';
}
export function baixaFitxer(fitxer: File) {
  const u = URL.createObjectURL(fitxer);
  const a = Object.assign(document.createElement('a'), { href: u, download: fitxer.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}

/** Menú de compartir del telèfon amb un text i un enllaç. Si no n'hi ha, es copia. */
export async function comparteixText(d: { title: string; text: string; url: string }): Promise<'compartit' | 'copiat' | 'cancel·lat'> {
  if (navigator.share) { try { await navigator.share(d); return 'compartit'; } catch (e) { if ((e as DOMException).name === 'AbortError') return 'cancel·lat'; } }
  try { await navigator.clipboard.writeText(`${d.text} ${d.url}`); return 'copiat'; } catch { return 'cancel·lat'; }
}
