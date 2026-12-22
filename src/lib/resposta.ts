/**
 * Resposta als tocs.
 * - iPhone: Safari no té navigator.vibrate, i des d'iOS 26.5 cap programa web no pot fer vibrar el telèfon. L'únic control que
 *   ho fa és l'interruptor natiu, quan el dit el toca. Per això els interruptors de l'app són els natius i la resta respon amb la vista.
 * - Android: a més, una vibració curta.
 */
export function vibraSiPot(patro: number | number[] = 8): boolean {
  try { return typeof navigator.vibrate === 'function' && navigator.vibrate(patro); } catch { return false; }
}
const TOCABLES = '.boto, .rodo, .resultats button, .sota-resultats button, .pas button, .opcions button, .respostes button, .graella-pals button, .graella-forats button, .joc-peu button';
/** Marca el control tocat i el full d'estil hi fa un pols curt. L'atribut alterna perquè l'animació torni a començar. */
export function activaResposta(arrel: Document = document) {
  arrel.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>(TOCABLES);
    if (b && !(b as HTMLButtonElement).disabled) b.dataset.resposta = b.dataset.resposta === 'a' ? 'b' : 'a';
  }, { capture: true });
}
