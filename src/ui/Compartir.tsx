import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pal, Perfil, Ronda } from '../tipus';
import type { Rastre } from '../lib/activitat';
import { aBlob, CLAUS, disponibles, MIDES, MOSTRA, NOM_CLAU, pintaAeria, pintaPeu, pintaPlantilla, type Clau, type Format, type Plantilla, type Tinta } from '../lib/compartir';
import { baixaFitxer, comparteixFitxer } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { ambGrafica, justet } from '../lib/retrats';
import { llumDe } from '../paisatge/cel';
import { dadesFilm } from '../lib/videoRonda';
import type { RecordPersonal } from '../lib/records';
import { COMPOSICIONS, dadesTargeta, pintaFons, pintaTargeta, teComposicio, type Composicio, type Fons } from '../lib/targetes';
import { Avis, FilaInterruptor, FilaTria, Full, Grup, Segment, useAvisos } from './components';
import { Icona } from './Icona';
import { urlTessela } from './mapes-url';

const potCopiar = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

type Peca = Plantilla | Composicio;
const esComposicio = (p: Peca): p is Composicio => COMPOSICIONS.includes(p as Composicio);
const nomPeca = (p: Peca): string => ({ resum: tr`Resum`, detall: tr`Estadístiques`, evolucio: tr`Evolució`, moments: tr`Moments`, comparativa: tr`Comparativa`, recorregut: tr`Recorregut`, minimalista: tr`Adhesiu`, aeria: tr`Foto aèria`, forat3d: tr`Forat en 3D` })[p];
/** La foto de la persona es queda al telèfon: només es dibuixa a sota de la targeta. Es redueix perquè un mòbil no es quedi sense memòria */
async function llegeixFoto(f: File): Promise<HTMLCanvasElement> { const im = await createImageBitmap(f), k = Math.min(1, 2160 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close(); return c; }

/** Compartir l'activitat: es tria una plantilla, es veu tal com quedarà i es comparteix o es baixa. El que es veu és el fitxer mateix. */
export default function Compartir({ r, pals, perfil, rastre, totes, nous, alVideo, tanca }: { r: Ronda; pals: Pal[]; perfil: Perfil; rastre: Rastre | undefined; totes: Ronda[]; nous: RecordPersonal[]; alVideo: () => void; tanca: () => void }) {
  const [contorns, setContorns] = useState<Contorn[] | null>(null), [plantilla, setPlantilla] = useState<Peca>('resum'), [fonsHistoria, setFonsHistoria] = useState<Fons>('transparent'), [fonsAltres, setFonsAltres] = useState<Fons>('verd'), [propia, setPropia] = useState<HTMLCanvasElement | null>(null), [nom, setNom] = useState(true), [ambData, setAmbData] = useState(true), tira = useRef<HTMLDivElement>(null), [format, setFormat] = useState<Format>('9:16'), [tinta, setTinta] = useState<Tinta>('clar'), [mostra, setMostra] = useState(MOSTRA), [numero, setNumero] = useState<number | null>(null), [vista, setVista] = useState<'aeria' | 'portada'>('aeria');
  const cv = useRef<HTMLCanvasElement>(null), torn = useRef(0), foto = useRef<{ clau: string; c: HTMLCanvasElement } | null>(null), [estat, setEstat] = useState<'fent' | 'llest' | 'error'>('fent'), { torrada, pregunta } = useAvisos();
  useEffect(() => { let viu = true; void carregaContorns(r.campId).then((c) => viu && setContorns(c)); return () => { viu = false; }; }, [r.campId]);
  const d = useMemo(() => dadesTargeta(r, rastre, contorns ?? [], pals, perfil.unitat, totes, nous), [r, rastre, contorns, pals, perfil.unitat, totes, nous]), hi = disponibles(d), dibuix = plantilla !== 'aeria' && plantilla !== 'forat3d', m = mostra[esComposicio(plantilla) ? 'minimalista' : plantilla];
  const situats = useMemo(() => dadesFilm(r, pals, contorns ?? [], perfil.unitat).situats, [r, pals, contorns, perfil.unitat]);
  // Per defecte, el millor forat, i entre iguals el que té cops marcats
  const triat = situats.find((f) => f.n === numero) ?? [...situats].sort((a, b) => (a.d ?? 9) - (b.d ?? 9) || r.cops.filter((c) => c.numeroForat === b.n).length - r.cops.filter((c) => c.numeroForat === a.n).length)[0];
  // Les històries surten d'entrada com a PNG transparent, per posar-les a sobre d'una foto pròpia; la resta de formats, amb fons verd
  const historia = format === '9:16', fons = historia ? fonsHistoria : fonsAltres, setFons = historia ? setFonsHistoria : setFonsAltres, transparent = dibuix && fons === 'transparent', enganxa = transparent && potCopiar();
  const [W, H] = MIDES[format];
  const pintaPeca = (x: CanvasRenderingContext2D, p: Peca, f: Format) => { if (esComposicio(p)) pintaTargeta(x, d, { composicio: p, format: f, fons, tinta, foto: propia, nom, data: ambData }); else { pintaFons(x, ...MIDES[f], fons, propia); pintaPlantilla(x, d, { format: f, tinta: fons === 'transparent' ? tinta : fons === 'clar' ? 'fosc' : 'clar', mostra: mostra.minimalista }); } };
  useEffect(() => {
    const c = cv.current; if (!c || !contorns) return; const jo = ++torn.current, vell = () => jo !== torn.current; let id = 0;
    const pinta = async () => {
      // Es pinta a part i es passa de cop: mentre es prepara una foto no es veu mai una imatge a mitges
      const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d')!;
      if (dibuix) pintaPeca(x, plantilla, format);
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
  }, [contorns, d, plantilla, format, tinta, m, W, H, dibuix, triat, vista, r, fons, propia, nom, ambData]); // eslint-disable-line react-hooks/exhaustive-deps
  const peces: Peca[] = [...COMPOSICIONS.filter((c) => teComposicio(d, c)), 'minimalista', ...(d.traçat ? ['aeria' as const] : []), ...(situats.length && ambGrafica() ? ['forat3d' as const] : [])], quines = peces.join();
  // Miniatures de debò: cada una és la targeta sencera, reduïda. Una per fotograma, perquè obrir la pantalla no s'encalli
  useEffect(() => {
    if (!contorns) return; const L = [...(tira.current?.querySelectorAll<HTMLCanvasElement>('canvas[data-peca]') ?? [])], g = document.createElement('canvas'); [g.width, g.height] = MIDES['4:5']; let id = 0;
    const una = () => { const c = L.shift(); if (!c) return; const y = g.getContext('2d')!; y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, g.width, g.height); pintaPeca(y, c.dataset.peca as Peca, '4:5'); const x = c.getContext('2d')!; x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height); id = requestAnimationFrame(una); };
    id = requestAnimationFrame(una); return () => cancelAnimationFrame(id);
  }, [contorns, d, tinta, fons, propia, nom, ambData, quines, mostra.minimalista]); // eslint-disable-line react-hooks/exhaustive-deps
  const fitxer = async () => new File([await aBlob(cv.current!)], `rius-golf-${r.data.slice(0, 10)}-${plantilla}.png`, { type: 'image/png' });
  const fes = (f: () => Promise<void>) => void f().catch(() => torrada(tr`No s'ha pogut crear el fitxer`));
  const tria = (p: Peca) => { setPlantilla(p); if (p !== 'aeria' && p !== 'forat3d' && format === '16:9') setFormat('9:16'); };
  const posaFoto = (f: File | undefined) => { if (f) void llegeixFoto(f).then((c) => { setPropia(c); setFons('foto'); }).catch(() => torrada(tr`Aquesta foto no s'ha pogut obrir`)); };
  return (
    <Full titol={tr`Comparteix l'activitat`} tanca={tanca} alt>
      <div className={`previa ${transparent ? `quadres ${tinta}` : ''}`}><canvas ref={cv} style={{ aspectRatio: `${W} / ${H}` }} data-estat={estat} data-plantilla={plantilla} role="img" aria-label={tr`Vista prèvia de la imatge`} />{estat === 'fent' && <span className="roda" role="status" aria-label={tr`Carregant…`} />}</div>
      {estat === 'error' && <Avis>{plantilla === 'aeria' ? tr`La foto aèria necessita connexió. Torna-ho a provar quan en tinguis.` : tr`Aquest telèfon no ha pogut dibuixar el forat en 3D. Prova una altra plantilla.`}</Avis>}
      <div className="accions compartir-accions">
        <button className={enganxa ? '' : 'fort'} disabled={estat !== 'llest'} onClick={() => fes(async () => { const x = await comparteixFitxer(await fitxer(), tr`Ronda a ${r.copia.campNom}`, () => pregunta({ titol: tr`La imatge és a punt`, accepta: tr`Comparteix` })); if (x === 'baixat') torrada(tr`Fitxer baixat`); })}><Icona nom="comparteix" />{tr`Comparteix`}</button>
        <button disabled={estat !== 'llest'} onClick={() => fes(async () => { baixaFitxer(await fitxer()); torrada(tr`Fitxer baixat`); })}><Icona nom="baixa" />{tr`Baixa PNG`}</button>
        {potCopiar() && <button className={enganxa ? 'fort' : ''} disabled={estat !== 'llest'} onClick={() => fes(async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': aBlob(cv.current!) })]); torrada(tr`Imatge copiada. Enganxa-la a la teva història`); })}><Icona nom="capes" />{tr`Copia`}</button>}
        <button onClick={alVideo}><Icona nom="video" />{tr`Vídeo`}</button>
      </div>
      <div ref={tira} className="tira-peces" role="radiogroup" aria-label={tr`Plantilla`}>{peces.map((p) => <button key={p} type="button" role="radio" aria-checked={plantilla === p} onClick={(e) => { tria(p); e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); }}>{p === 'aeria' || p === 'forat3d' ? <i className={p}><Icona nom={p === 'aeria' ? 'mapa' : 'bandera'} /></i> : <canvas data-peca={p} width={184} height={230} className={transparent ? `quadres ${tinta}` : ''} aria-hidden />}<span>{nomPeca(p)}</span></button>)}</div>
      <Segment bloc etiqueta={tr`Format`} valor={format} onCanvi={setFormat} opcions={[{ v: '9:16', t: tr`Història` }, { v: '4:5', t: tr`Publicació` }, { v: '1:1', t: tr`Quadrat` }, ...(dibuix ? [] : [{ v: '16:9' as const, t: tr`Apaïsat` }])]} />
      {dibuix && <><Segment bloc etiqueta={tr`Fons`} valor={fons} onCanvi={setFons} opcions={[{ v: 'verd', t: tr`Verd` }, { v: 'clar', t: tr`Clar` }, { v: 'transparent', t: tr`Transparent` }, ...(propia ? [{ v: 'foto' as const, t: tr`Foto` }] : [])]} />
        <label className="boto-foto"><Icona nom="camera" />{propia ? tr`Canvia la foto` : tr`Posa-hi una foto teva`}<input type="file" accept="image/*" onChange={(e) => { posaFoto(e.target.files?.[0]); e.target.value = ''; }} /></label></>}
      {transparent && <Segment bloc etiqueta={tr`Color del text`} valor={tinta} onCanvi={setTinta} opcions={[{ v: 'clar', t: tr`Text blanc` }, { v: 'fosc', t: tr`Text negre` }]} />}
      {plantilla === 'forat3d' && triat && <Grup peu={r.cops.some((c) => c.numeroForat === triat.n) ? tr`Dels cops marcats se'n sap l'inici i el final. L'alçada del vol és estimada.` : undefined}><FilaTria titol={tr`Forat`} valor={String(triat.n)} onCanvi={(v) => setNumero(Number(v))} opcions={situats.map((f) => ({ v: String(f.n), t: tr`Forat ${f.n}` }))} /><FilaTria titol={tr`Punt de vista`} valor={vista} onCanvi={(v) => setVista(v as 'aeria')} opcions={[{ v: 'portada', t: tr`Des del tee` }, { v: 'aeria', t: tr`Des de l'aire` }]} /></Grup>}
      {esComposicio(plantilla) ? <Grup titol={tr`Què hi surt`} peu={tr`Només hi surt el que has apuntat. Amb els putts i els carrers, les targetes són més completes.`}><FilaInterruptor titol={tr`El teu nom`} valor={nom} onCanvi={setNom} /><FilaInterruptor titol={tr`Data`} valor={ambData} onCanvi={setAmbData} /></Grup>
        : <Grup titol={tr`Què hi surt`}>{CLAUS.map((k: Clau) => hi[k] ? <FilaInterruptor key={k} titol={NOM_CLAU(k)} valor={m[k]} onCanvi={(v) => setMostra({ ...mostra, [plantilla]: { ...m, [k]: v } })} /> : <div key={k} className="fila"><span className="fila-cos"><b>{NOM_CLAU(k)}</b></span><span className="gris">{tr`No disponible`}</span></div>)}</Grup>}
      {transparent && <p className="nota" style={{ margin: '0 4px 12px' }}>{enganxa ? tr`El fons és transparent. Per a Instagram: toca Copia, obre la història amb la teva foto, toca Aa i enganxa.` : tr`El fons és transparent: posa la imatge a sobre d'una foto o d'un vídeo teu.`}</p>}
    </Full>
  );
}
