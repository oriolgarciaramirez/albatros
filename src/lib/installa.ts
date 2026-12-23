/** La instal·lació segons on s'ha obert l'enllaç. Android avisa un sol cop, i d'hora: cal escoltar-ho des de l'arrencada. */
type Oferta = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let oferta: Oferta | null = null, feta = false;
const avisa = () => dispatchEvent(new Event('installacio'));
if (typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); oferta = e as Oferta; avisa(); });
  addEventListener('appinstalled', () => { feta = true; oferta = null; avisa(); });
}
export const estatInstalacio = () => (feta ? 'feta' : oferta ? 'oferta' : 'manual');
export async function installa() { const o = oferta; if (!o) return; await o.prompt(); if ((await o.userChoice).outcome === 'accepted') feta = true; oferta = null; avisa(); }
/** Els navegadors de dins d'una altra app (Instagram i companyia) no deixen afegir res a la pantalla d'inici */
export const dinsDunaApp = (ua: string) => /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|LinkedInApp/i.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua));
export const esAndroid = (ua: string) => /Android/i.test(ua);
