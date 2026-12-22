import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import { comparteixFitxer } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import type { RecordPersonal } from '../lib/records';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { carregaImatge } from '../lib/targetaImatge';
import { gravaPellicula, pellicula, potGravar, VH, VW } from '../lib/videoRonda';
import { Avis, Carregant, Full, useAvisos } from './components';
import { Icona } from './Icona';

/** Vista prèvia en bucle del resum, i el fitxer de vídeo quan es demana. */
export default function VideoRonda({ r, pals, nous, perfil, golfista, tanca }: { r: Ronda; pals: Pal[]; nous: RecordPersonal[]; perfil: Perfil; golfista: string | null; tanca: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), aturat = useRef(false), [cs, setCs] = useState<Contorn[] | null>(null), [img, setImg] = useState<HTMLImageElement | null>(null), [grava, setGrava] = useState<number | null>(null), [fitxer, setFitxer] = useState<File | null>(null), [err, setErr] = useState<string | null>(null);
  const { torrada, pregunta } = useAvisos(), pot = potGravar();
  useEffect(() => { let mort = false; aturat.current = false; void Promise.all([carregaContorns(r.campId), golfista ? carregaImatge(golfista) : null]).then(([c, i]) => { if (!mort) { setImg(i); setCs(c); } }); return () => { mort = true; aturat.current = true; }; }, [r.campId, golfista]);
  const p = useMemo(() => (cs ? pellicula(r, pals, cs, nous, perfil.unitat, img) : null), [cs, img, r, pals, nous, perfil.unitat]);
  useEffect(() => {
    const x = cv.current?.getContext('2d'); if (!p || !x || grava !== null) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { p.dibuixa(x, p.durada - 0.4); return; }
    let id = 0; const t0 = performance.now(); const pas = (t: number) => { p.dibuixa(x, ((t - t0) / 1000) % (p.durada + 1)); id = requestAnimationFrame(pas); }; id = requestAnimationFrame(pas); return () => cancelAnimationFrame(id);
  }, [p, grava]);
  const comparteix = async (f: File) => { const x = await comparteixFitxer(new File([f], `ronda-${r.data.slice(0, 10)}.${f.name.split('.').pop()}`, { type: f.type }), tr`Ronda a ${r.copia.campNom}`, () => pregunta({ titol: tr`El vídeo és a punt`, accepta: tr`Comparteix` })); if (x === 'baixat') torrada(tr`Fitxer baixat`); };
  const crea = async () => {
    if (!p || !cv.current) return; setErr(null); setGrava(0);
    try { setFitxer(await gravaPellicula(cv.current, p, setGrava, () => aturat.current)); }
    catch (e) { if (!aturat.current) setErr((e as Error).message === 'amagat' ? tr`S'ha aturat perquè has sortit de l'app. Deixa-la oberta mentre es crea.` : tr`Aquest telèfon no ha pogut crear el vídeo. Pots compartir la targeta en imatge.`); }
    if (!aturat.current) setGrava(null);
  };
  return (
    <Full titol={tr`Vídeo de la ronda`} tanca={tanca} alt>
      {!p && <Carregant />}
      <canvas ref={cv} width={VW} height={VH} className="pellicula" role="img" aria-label={tr`Resum animat de la ronda a ${r.copia.campNom}`} hidden={!p} />
      {err && <Avis>{err}</Avis>}
      {!pot ? <Avis to="info">{tr`Aquest navegador pot ensenyar el resum, però no desar-lo com a vídeo.`}</Avis>
        : grava !== null ? <div className="carta farcit" role="status"><b>{tr`Creant el vídeo… no tanquis l'app`}</b><div className="progres"><i style={{ width: `${Math.round(grava * 100)}%` }} /></div></div>
          : fitxer ? <button className="boto" onClick={() => void comparteix(fitxer)}><Icona nom="comparteix" mida={20} />{tr`Comparteix el vídeo`}</button>
            : <button className="boto" disabled={!p} onClick={() => void crea()}><Icona nom="video" mida={20} />{tr`Crea el vídeo`}</button>}
      <p className="nota" style={{ margin: '10px 4px 0' }}>{p && tr`Dura ${Math.round(p.durada)} segons i no té so. Es crea al telèfon i triga el mateix que dura.`} {p && !p.ambMapa && tr`Aquest camp no té prou forats situats al mapa, i per això surt la targeta.`}</p>
    </Full>
  );
}
