import { useEffect, useRef, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import { comparteixFitxer } from '../lib/ganxos';
import { ambCodecs, duradaActes, gravaActes, potGravar, type Acte } from '../lib/gravaVideo';
import { idioma, tr } from '../lib/i18n';
import type { RecordPersonal } from '../lib/records';
import { carregaContorns } from '../lib/relleu';
import { ambGrafica, justet, llumAra, opcionsFigura } from '../lib/retrats';
import { carregaImatge } from '../lib/targetaImatge';
import { pellicula, VH, VW } from '../lib/videoRonda';
import { Avis, Full, Segment, useAvisos } from './components';
import { Icona } from './Icona';

/** El vídeo d'una ronda es fa un sol cop mentre l'app és oberta: tornar-hi és instantani */
const fets = new Map<string, File>();

/** El vídeo es crea sol en obrir-ho, es veu mentre es fa i queda a punt per compartir. */
export default function VideoRonda({ r, pals, nous, perfil, golfista, extres, tanca }: { r: Ronda; pals: Pal[]; nous: RecordPersonal[]; perfil: Perfil; golfista: string | null; extres: { metres: number | null; minuts: number | null }; tanca: () => void }) {
  const [ample, setAmple] = useState(false), clau = JSON.stringify([ample, r.id, r.resultatsPerForat, r.cops.length, perfil.avatar, perfil.unitat, idioma()]), cv = useRef<HTMLCanvasElement>(null), aturat = useRef(false), torn = useRef(0);
  const [u, setU] = useState(0), [fitxer, setFitxer] = useState<File | null>(() => fets.get(clau) ?? null), [url, setUrl] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [dura, setDura] = useState(15);
  const { torrada, pregunta } = useAvisos(), pot = potGravar(), dens = ambCodecs() && !justet() ? 1.5 : 1, W = (ample ? 1280 : 720) * dens, H = (ample ? 720 : 1280) * dens;
  const crea = async () => {
    if (!cv.current) return; const meva = ++torn.current; aturat.current = false; setErr(null); setU(0);
    const pla = async (): Promise<Acte[]> => { const cs = await carregaContorns(r.campId), im = golfista ? await carregaImatge(golfista) : null, p = pellicula(r, pals, cs, nous, perfil.unitat, im); return [{ dura: p.durada, pinta: (x, t) => { if (!ample) { p.dibuixa(x, t); return; } x.fillStyle = '#0b3d25'; x.fillRect(0, 0, 1280, 720); const k = 720 / VH; x.translate((1280 - VW * k) / 2, 0); x.scale(k, k); p.dibuixa(x, t); } }]; };
    const grava = async (l: Acte[]) => { setDura(duradaActes(l)); return gravaActes(cv.current!, l, setU, () => aturat.current || meva !== torn.current, dens); };
    try {
      let f: File;
      if (ambGrafica()) {
        try { const [{ cinema }, cs] = await Promise.all([import('../paisatge/cinema'), carregaContorns(r.campId)]); f = await grava(cinema(r, pals, cs, nous, perfil.unitat, opcionsFigura(perfil, pals), extres, { llum: llumAra() === 'dia' ? 'tarda' : llumAra(), lleuger: justet(), ample, dens }).actes); }
        catch (e) { if (aturat.current || meva !== torn.current || (e as Error).message === 'amagat') throw e; f = await grava(await pla()); }
      } else f = await grava(await pla());
      fets.set(clau, f); if (fets.size > 2) fets.delete([...fets.keys()][0]!); if (!aturat.current && meva === torn.current) setFitxer(f);
    } catch (e) { if (!aturat.current && meva === torn.current) setErr((e as Error).message === 'amagat' ? tr`S'ha aturat perquè has sortit de l'app. Deixa-la oberta mentre es crea.` : tr`Aquest telèfon no ha pogut crear el vídeo. Pots compartir la targeta en imatge.`); }
  };
  useEffect(() => { const ja = fets.get(clau) ?? null; setFitxer(ja); setErr(null); setU(0); if (ja || !pot) return undefined; const id = setTimeout(() => void crea(), 60); return () => { clearTimeout(id); aturat.current = true; }; /* eslint-disable-next-line */ }, [ample]);
  useEffect(() => { if (!fitxer) { setUrl(null); return; } const q = URL.createObjectURL(fitxer); setUrl(q); return () => URL.revokeObjectURL(q); }, [fitxer]);
  const comparteix = async (f: File) => { const x = await comparteixFitxer(new File([f], `ronda-${r.data.slice(0, 10)}.${f.name.split('.').pop()}`, { type: f.type }), tr`Ronda a ${r.copia.campNom}`, () => pregunta({ titol: tr`El vídeo és a punt`, accepta: tr`Comparteix` })); if (x === 'baixat') torrada(tr`Fitxer baixat`); };
  return (
    <Full titol={tr`Vídeo de la ronda`} tanca={tanca} alt>
      <div className={`pellicula-caixa ${ample ? 'ampla' : ''}`}>
        {url ? <video className="pellicula" src={url} autoPlay loop muted playsInline controls data-durada={dura.toFixed(1)} aria-label={tr`Resum animat de la ronda a ${r.copia.campNom}`} />
          : <canvas key={String(ample)} ref={cv} width={W} height={H} className="pellicula" role="img" aria-label={tr`Resum animat de la ronda a ${r.copia.campNom}`} />}
        {!url && !err && pot && <div className="pellicula-fent" role="status"><b>{tr`Creant el vídeo`}</b><div className="progres"><i style={{ width: `${Math.round(u * 100)}%` }} /></div></div>}
      </div>
      {pot && <Segment bloc etiqueta={tr`Format`} valor={ample ? 'h' : 'v'} onCanvi={(v) => setAmple(v === 'h')} opcions={[{ v: 'v', t: tr`Vertical, 9:16` }, { v: 'h', t: tr`Apaïsat, 16:9` }]} />}
      {err && <Avis>{err}</Avis>}
      {!pot ? <Avis to="info">{tr`Aquest navegador no pot crear vídeos. Pots compartir la targeta en imatge.`}</Avis>
        : fitxer ? <button className="boto" onClick={() => void comparteix(fitxer)}><Icona nom="comparteix" mida={20} />{tr`Comparteix el vídeo`}</button>
          : err ? <button className="boto" onClick={() => void crea()}><Icona nom="video" mida={20} />{tr`Torna-ho a provar`}</button> : null}
      {!fitxer && !err && pot && <p className="nota" style={{ margin: '10px 4px 0' }}>{tr`Es crea dins del telèfon. Deixa l'app oberta fins que acabi.`}</p>}
    </Full>
  );
}
