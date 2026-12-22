import { useEffect, useRef, useState } from 'react';
import type { Nota } from '../tipus';
import { bd } from '../lib/bd';

/** Id fix per lloc: la mateixa nota escrita des de dos aparells es barreja, no es duplica. */
export const idNota = (campId: string, recorregutId: string | null, numero: number | null) => [campId, recorregutId ?? '', numero ?? ''].join('|');
export async function desaNota(campId: string, recorregutId: string | null, numero: number | null, c: Partial<Nota>) {
  const id = idNota(campId, recorregutId, numero), abans = await bd.notes.get(id);
  const n: Nota = { id, campId, recorregutId, numero, text: '', ...abans, ...c, quan: new Date().toISOString() };
  if (!n.text.trim() && !n.estrelles) await bd.notes.delete(id); else await bd.notes.put(n);
}
export function EditaNota({ campId, recorregutId, numero, etiqueta, lloc }: { campId: string; recorregutId: string | null; numero: number | null; etiqueta: string; lloc: string }) {
  const [v, setV] = useState<string | null>(null);
  const cua = useRef(Promise.resolve());
  useEffect(() => { let mort = false; bd.notes.get(idNota(campId, recorregutId, numero)).then((n) => !mort && setV(n?.text ?? ''), () => !mort && setV('')); return () => { mort = true; }; }, [campId, recorregutId, numero]);
  return <textarea className="notes-area" aria-label={etiqueta} placeholder={lloc} value={v ?? ''} disabled={v === null} maxLength={2000}
    onChange={(e) => { const text = e.target.value; setV(text); cua.current = cua.current.then(() => desaNota(campId, recorregutId, numero, { text })).catch(() => {}); }} />;
}
