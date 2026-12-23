import dades from '../../dades/fotos.json';

/** Foto d'un club amb llicència lliure. La font, la llicència i la data de comprovació queden aquí i surten als crèdits. */
export type FotoClub = { fitxer: string; w: number; h: number; peu: string; autor: string; llicencia: string; urlLlicencia: string; font: string; any: string | null };
export type FotoPropia = { id: string; campId: string; dades: string; quan: string };
export const FOTOS = dades.fotos as Record<string, FotoClub[]>;
export const fotosClub = (id: string): FotoClub[] => FOTOS[id] ?? [];
export const urlFoto = (f: FotoClub) => `${import.meta.env.BASE_URL}fotos/${f.fitxer}`;

/** Redueix una foto del telèfon abans de desar-la: 1.600 píxels de costat llarg són de sobres per a la fitxa */
export async function redueixFoto(f: Blob, max = 1600): Promise<string> {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode(); const e = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * e); c.height = Math.round(i.naturalHeight * e);
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(u); }
}
