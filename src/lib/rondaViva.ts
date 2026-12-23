import type { Ronda } from '../tipus';
import { bd } from './bd';

/**
 * Un sol lloc per canviar una ronda des de fora de la targeta. Si la pantalla de joc la té oberta, el canvi passa per la seva memòria,
 * que és la que mana; si no, per la base de dades. Així un toc i un resultat que arriba alhora no es trepitgen mai.
 */
type Canvi = (r: Ronda) => Ronda;
let oberta: { id: string; aplica: (f: Canvi) => Promise<void> } | null = null;
export function obreRonda(id: string, aplica: (f: Canvi) => Promise<void>) { const x = { id, aplica }; oberta = x; return () => { if (oberta === x) oberta = null; }; }
export async function canviaRonda(id: string, f: Canvi): Promise<boolean> {
  if (oberta?.id === id) { await oberta.aplica(f); return true; }
  let hi = false;
  await bd.transaction('rw', bd.rondes, async () => { const r = await bd.rondes.get(id); if (!r) return; hi = true; const n = f(r); if (n !== r) await bd.rondes.put(n); });
  return hi;
}
