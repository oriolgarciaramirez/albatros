import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import type { Rastre } from '../lib/activitat';
import { aBlob, CLAUS, dadesCompartir, disponibles, MIDES, MOSTRA, NOM_CLAU, pintaAeria, pintaPeu, pintaPlantilla, type Clau, type Format, type Plantilla, type Tinta } from '../lib/compartir';
import { baixaFitxer, comparteixFitxer } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { ambGrafica, justet } from '../lib/retrats';
import { llumDe } from '../paisatge/cel';
import { dadesFilm } from '../lib/videoRonda';
import { Avis, FilaInterruptor, FilaTria, Full, Grup, Segment, useAvisos } from './components';
import { Icona } from './Icona';
import { urlTessela } from './mapes-url';

const potCopiar = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

/** Compartir l'activitat: es tria una plantilla, es veu tal com quedarà i es comparteix o es baixa. El que es veu és el fitxer mateix. */
export default function Compartir({ r, pals, perfil, rastre, alVideo, tanca }: { r: Ronda; pals: Pal[]; perfil: Perfil; rastre: Rastre | undefined; alVideo: () => void; tanca: () => void }) {
  const [contorns, setContorns] = useState<Contorn[] | null>(null), [plantilla, setPlantilla] = useState<Plantilla>('minimalista'), [format, setFormat] = useState<Format>('9:16'), [tinta, setTinta] = useState<Tinta>('clar'), [mostra, setMostra] = useState(MOSTRA), [numero, setNumero] = useState<number | null>(null), [vista, setVista] = useState<'aeria' | 'portada'>('aeria');
  const cv = useRef<HTMLCanvasElement>(null), torn = useRef(0), foto = useRef<{ clau: string; c: HTMLCanvasElement } | null>(null), [estat, setEstat] = useState<'fent' | 'llest' | 'error'>('fent'), { torrada, pregunta } = useAvisos();
  useEffect(() => { let viu = true; void carregaContorns(r.campId).then((c) => viu && setContorns(c)); return () => { viu = false; }; }, [r.campId]);
  const d = useMemo(() => dadesCompartir(r, rastre, contorns ?? [], pals, perfil.unitat), [r, rastre, contorns, pals, perfil.unitat]), hi = disponibles(d), m = mostra[plantilla], transparent = plantilla !== 'aeria' && plantilla !== 'forat3d';
  const situats = useMemo(() => dadesFilm(r, pals, contorns ?? [], perfil.unitat).situats, [r, pals, contorns, perfil.unitat]);
  // Per defecte, el millor forat, i entre iguals el que té cops marcats
  const triat = situats.find((f) => f.n === numero) ?? [...situats].sort((a, b) => (a.d ?? 9) - (b.d ?? 9) || r.cops.filter((c) => c.numeroForat === b.n).length - r.cops.filter((c) => c.numeroForat === a.n).length)[0];
  const [W, H] = MIDES[format];
  useEffect(() => {
    const c = cv.current; if (!c || !contorns) return; const jo = ++torn.current, vell = () => jo !== torn.current; let id = 0;
    const pinta = async () => {
      // Es pinta a part i es passa de cop: mentre es prepara una foto no es veu mai una imatge a mitges
      const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d')!;
      if (transparent) pintaPlantilla(x, d, { plantilla: plantilla as 'minimalista', format, tinta, mostra: m });
      else {
        const clau = JSON.stringify([plantilla, format, triat?.n, vista, r.cops.length]), aeria = plantilla === 'aeria';
        if (foto.current?.clau !== clau) {
          setEstat('fent'); let im: HTMLCanvasElement | null;
          if (aeria) { im = document.createElement('canvas'); im.width = W; im.height = H; await pintaAeria(im.getContext('2d')!, d.traçat!, format, (z, i, j) => urlTessela('orto', z, i, j)); }
          else { const { fotoForat } = await import('../paisatge/cinema'), l = llumDe(new Date(r.data).getHours()); im = await fotoForat(r.campId, { pos: triat!.pos!, par: triat!.par }, r.cops.filter((k) => k.numeroForat === triat!.n).map((k) => ({ inici: k.inici, final: k.final, pal: pals.find((q) => q.id === k.palId)?.tipus ?? null })), contorns, W, H, vista, { llum: l === 'vespre' ? 'tarda' : l, lleuger: justet() }); }
          if (!im) throw new Error('sense 3D'); if (vell()) return; foto.current = { clau, c: im };
        }
        x.drawImage(foto.current!.c, 0, 0);
        pintaPeu(x, W, H, d, m, aeria && !d.traçat!.forats.length ? 'ICGC, CC BY 4.0' : 'ICGC, CC BY 4.0 · © OpenStreetMap', aeria ? null : [tr`Forat ${triat!.n}`, tr`par ${triat!.par}`, triat!.q.cops !== null ? tr`${triat!.q.cops} cops` : null].filter(Boolean).join(' · '));
      }
      if (vell()) return; c.width = W; c.height = H; c.getContext('2d')!.drawImage(o, 0, 0); setEstat('llest');
    };
    id = requestAnimationFrame(() => void pinta().catch(() => { if (!vell()) setEstat('error'); })); return () => cancelAnimationFrame(id);
  }, [contorns, d, plantilla, format, tinta, m, W, H, transparent, triat, vista, r]);
  const fitxer = async () => new File([await aBlob(cv.current!)], `rius-golf-${r.data.slice(0, 10)}-${plantilla}.png`, { type: 'image/png' });
  const fes = (f: () => Promise<void>) => void f().catch(() => torrada(tr`No s'ha pogut crear el fitxer`));
  const opcions: { v: Plantilla; t: string }[] = [{ v: 'minimalista', t: tr`Minimalista` }, { v: 'estadistiques', t: tr`Estadístiques` }, { v: 'recorregut', t: tr`Recorregut` }, ...(d.traçat ? [{ v: 'aeria' as const, t: tr`Foto aèria` }] : []), ...(situats.length && ambGrafica() ? [{ v: 'forat3d' as const, t: tr`Forat en 3D` }] : [])];
  return (
    <Full titol={tr`Comparteix l'activitat`} tanca={tanca} alt>
      <div className={`previa ${transparent ? `quadres ${tinta}` : ''}`}><canvas ref={cv} style={{ aspectRatio: `${W} / ${H}` }} data-estat={estat} data-plantilla={plantilla} role="img" aria-label={tr`Vista prèvia de la imatge`} />{estat === 'fent' && <span className="roda" role="status" aria-label={tr`Carregant…`} />}</div>
      {estat === 'error' && <Avis>{plantilla === 'aeria' ? tr`La foto aèria necessita connexió. Torna-ho a provar quan en tinguis.` : tr`Aquest telèfon no ha pogut dibuixar el forat en 3D. Prova una altra plantilla.`}</Avis>}
      <div className="accions compartir-accions">
        <button className="fort" disabled={estat !== 'llest'} onClick={() => fes(async () => { const x = await comparteixFitxer(await fitxer(), tr`Ronda a ${r.copia.campNom}`, () => pregunta({ titol: tr`La imatge és a punt`, accepta: tr`Comparteix` })); if (x === 'baixat') torrada(tr`Fitxer baixat`); })}><Icona nom="comparteix" />{tr`Comparteix`}</button>
        <button disabled={estat !== 'llest'} onClick={() => fes(async () => { baixaFitxer(await fitxer()); torrada(tr`Fitxer baixat`); })}><Icona nom="baixa" />{tr`Baixa PNG`}</button>
        {potCopiar() && <button disabled={estat !== 'llest'} onClick={() => fes(async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': aBlob(cv.current!) })]); torrada(tr`Imatge copiada. Enganxa-la a la teva història`); })}><Icona nom="capes" />{tr`Copia`}</button>}
        <button onClick={alVideo}><Icona nom="video" />{tr`Vídeo`}</button>
      </div>
      <div className="xips plantilles" role="radiogroup" aria-label={tr`Plantilla`}>{opcions.map((o) => <button key={o.v} type="button" role="radio" aria-checked={plantilla === o.v} className={`xip ${plantilla === o.v ? 'actiu' : ''}`} onClick={() => setPlantilla(o.v)}>{o.t}</button>)}</div>
      <Segment bloc etiqueta={tr`Format`} valor={format} onCanvi={setFormat} opcions={[{ v: '9:16', t: tr`Història` }, { v: '4:5', t: tr`Publicació` }, { v: '1:1', t: tr`Quadrat` }, ...(transparent ? [] : [{ v: '16:9' as const, t: tr`Apaïsat` }])]} />
      {transparent && <Segment bloc etiqueta={tr`Color del text`} valor={tinta} onCanvi={setTinta} opcions={[{ v: 'clar', t: tr`Text blanc` }, { v: 'fosc', t: tr`Text negre` }]} />}
      {plantilla === 'recorregut' && !d.traçat && <Avis to="info">{tr`Aquesta ronda no té cap recorregut desat i el camp encara no té els forats situats: surten només les xifres.`}</Avis>}
      {plantilla === 'forat3d' && triat && <Grup peu={r.cops.some((c) => c.numeroForat === triat.n) ? tr`Dels cops marcats se'n sap l'inici i el final. L'alçada del vol és estimada.` : undefined}><FilaTria titol={tr`Forat`} valor={String(triat.n)} onCanvi={(v) => setNumero(Number(v))} opcions={situats.map((f) => ({ v: String(f.n), t: tr`Forat ${f.n}` }))} /><FilaTria titol={tr`Punt de vista`} valor={vista} onCanvi={(v) => setVista(v as 'aeria')} opcions={[{ v: 'portada', t: tr`Des del tee` }, { v: 'aeria', t: tr`Des de l'aire` }]} /></Grup>}
      <Grup titol={tr`Què hi surt`}>{CLAUS.map((k: Clau) => hi[k] ? <FilaInterruptor key={k} titol={NOM_CLAU(k)} valor={m[k]} onCanvi={(v) => setMostra({ ...mostra, [plantilla]: { ...m, [k]: v } })} /> : <div key={k} className="fila"><span className="fila-cos"><b>{NOM_CLAU(k)}</b></span><span className="gris">{tr`No disponible`}</span></div>)}</Grup>
      {transparent && <p className="nota" style={{ margin: '0 4px 12px' }}>{tr`El fons és transparent: posa la imatge a sobre d'una foto o d'un vídeo teu.`}</p>}
    </Full>
  );
}
