/** Qui fa servir l'app en aquest telèfon. Cada compte té la seva pròpia base de dades; el convidat fa servir la de sempre. */
export type Sessio = { uid: string; correu: string };
const CLAU = 'compte';
function llegeix(): Sessio | null {
  try { const s = JSON.parse(localStorage.getItem(CLAU) ?? 'null'); return typeof s?.uid === 'string' && typeof s?.correu === 'string' ? s : null; } catch { return null; }
}
/** Es decideix en arrencar. Canviar d'usuari recarrega l'app, i així cap pantalla no pot quedar amb dades d'un altre. */
export const sessio: Sessio | null = llegeix();
export const BD_CONVIDAT = 'albatros';
export const nomBd = (uid: string | null) => (uid ? `rius-${uid}` : BD_CONVIDAT);
export function desaSessio(s: Sessio | null) { if (s) localStorage.setItem(CLAU, JSON.stringify(s)); else localStorage.removeItem(CLAU); }
/** Claus de localStorage amb dades personals: una per usuari. */
export const clauUsuari = (k: string, uid = sessio?.uid) => (uid ? `${k}@${uid}` : k);
