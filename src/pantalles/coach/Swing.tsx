import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import type { Pal, Perfil, VideoSwing } from '../../tipus';
import { bd, desaVideo, canviaPerfil, nomPalDe } from '../../lib/bd';
import { ves } from '../../lib/encaminador';
import { dataHora, llegeixNombre, nouId } from '../../lib/format';
import { tr } from '../../lib/i18n';
import { vibraSiPot } from '../../lib/resposta';
import { analitza, textConfianca, type VistaSwing } from '../../lib/swing';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaText, FilaTria, Grup, Pantalla, Segment, useAvisos } from '../../ui/components';
import { Icona } from '../../ui/Icona';
import { Eines, textVel, VELOCITATS, VideoDibuix, type Eina, type Forma } from './Reproductor';

const MAX_MB = 200, CAP: Pal[] = [];
export const nomVista = (v: VistaSwing) => (v === 'cara' ? tr`De cara` : tr`Des de darrere`);

const blobs = new WeakMap<object, Blob>();
/** El vídeo desat, sigui quina sigui la forma en què s'ha pogut desar. Sempre el mateix objecte, perquè el reproductor no el torni a carregar. */
function blobDe(x: VideoSwing): Blob { if (x.blob instanceof Blob) return x.blob; let b = blobs.get(x.blob); if (!b) { b = new Blob([x.blob.dades], { type: x.blob.tipus }); blobs.set(x.blob, b); } return b; }
async function miniatura(b: Blob): Promise<{ durada: number; mini: string | null }> {
  const { obreVideo, vesA } = await import('../../lib/posa'); const { v, tanca } = await obreVideo(b);
  try { await vesA(v, Math.min(0.3, v.duration / 3)); const c = document.createElement('canvas'), k = 160 / v.videoHeight; c.height = 160; c.width = Math.max(1, Math.round(v.videoWidth * k)); c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); return { durada: v.duration, mini: c.toDataURL('image/jpeg', 0.7) }; } finally { tanca(); }
}

/** Silueta i línies perquè la persona surti sencera i centrada. */
function Guia({ vista, esquerra }: { vista: VistaSwing; esquerra: boolean }) {
  return (
    <svg viewBox="0 0 90 160" className="guia" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style={{ transform: esquerra ? 'scaleX(-1)' : undefined }}>
      <rect x="6" y="12" width="78" height="138" rx="4" /><path d="M6 138H84" strokeDasharray="3 3" />
      {vista === 'cara' ? <path d="M45 40a6.500 7.500 0 1 0 .1 0M45 55c-9 0-12 4-13 10l-1 14 11 13M45 55c9 0 12 4 13 10l1 14-13 13M36 72l2 24-6 20-1 21M54 72l-2 24 6 20 1 21M44 92l-1 44" /> : <path d="M52 41a6.500 7.500 0 1 0 .1 0M48 57c-6 5-10 16-12 30l6 22-4 28M48 57l8 26 3 6M42 90l10 18-6 29M59 89l16 47" />}
    </svg>
  );
}
export function SwingNou({ perfil }: { perfil: Perfil }) {
  const [vista, setVista] = useState<VistaSwing>('cara'), [cam, setCam] = useState<'no' | 'demanant' | 'si' | 'error'>('no'), [compte, setCompte] = useState<number | null>(null), [gravant, setGravant] = useState(false), [desant, setDesant] = useState(false), [frontal, setFrontal] = useState(false);
  const v = useRef<HTMLVideoElement>(null), flux = useRef<MediaStream | null>(null), rec = useRef<MediaRecorder | null>(null), fitxer = useRef<HTMLInputElement>(null), viu = useRef(true);
  const { torrada } = useAvisos();
  const atura = () => { flux.current?.getTracks().forEach((t) => t.stop()); flux.current = null; };
  useEffect(() => { viu.current = true; return () => { viu.current = false; if (rec.current?.state === 'recording') rec.current.stop(); atura(); }; }, []);
  useEffect(() => { const q = v.current; if (cam === 'si' && q && flux.current) { q.srcObject = flux.current; void q.play().catch(() => {}); } }, [cam]);
  const obre = async (front = frontal) => {
    setCam('demanant'); atura();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1080 }, height: { ideal: 1920 }, frameRate: { ideal: 60 } } });
      if (!viu.current) { s.getTracks().forEach((t) => t.stop()); return; }
      flux.current = s; setCam('si');
    } catch { setCam('error'); }
  };
  const desa = async (blob: Blob) => {
    if (blob.size > MAX_MB * 1e6) { torrada(tr`El vídeo passa de ${MAX_MB} MB. Retalla'l a Fotos i torna-hi.`); return; }
    setDesant(true);
    try { const m = await miniatura(blob), id = nouId(); await desaVideo(bd, { id, quan: new Date().toISOString(), vista, palId: null, durada: m.durada, mini: m.mini, nota: '', analisi: null, punts: null }, blob); atura(); ves(`/coach/swing/${id}`, true); }
    catch (e) { setDesant(false); torrada((e as Error).name === 'QuotaExceededError' ? tr`No queda espai al telèfon.` : tr`Aquest vídeo no es pot llegir. Prova'n un altre.`); }
  };
  const grava = () => {
    scrollTo({ top: 0 }); let n = 5; setCompte(n);
    const id = setInterval(() => {
      if (!viu.current) { clearInterval(id); return; }
      if (--n > 0) { setCompte(n); vibraSiPot(20); return; }
      clearInterval(id); setCompte(null); if (!flux.current) return;
      const tipus = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(flux.current, { ...(tipus ? { mimeType: tipus } : {}), videoBitsPerSecond: 10_000_000 }), tros: Blob[] = [];
      r.ondataavailable = (e) => { if (e.data.size) tros.push(e.data); }; r.onstop = () => { setGravant(false); if (viu.current && tros.length) void desa(new Blob(tros, { type: r.mimeType })); };
      rec.current = r; r.start(); setGravant(true); setTimeout(() => { if (r.state === 'recording') r.stop(); }, 8000);
    }, 1000);
  };
  if (desant) return <Pantalla titol={tr`Vídeo nou`} enrereA="/coach"><Carregant text={tr`Desant el vídeo al telèfon…`} /></Pantalla>;
  return (
    <Pantalla titol={tr`Vídeo nou`} enrereA="/coach">
      <Segment bloc etiqueta={tr`Des d'on es grava`} valor={vista} onCanvi={setVista} opcions={[{ v: 'cara', t: tr`De cara` }, { v: 'darrere', t: tr`Des de darrere` }]} />
      {cam === 'si' ? (
        <>
          <div className="camera"><video ref={v} muted playsInline autoPlay style={{ transform: frontal ? 'scaleX(-1)' : undefined }} /><Guia vista={vista} esquerra={!!perfil.esquerra !== (frontal && vista === 'darrere')} />{compte !== null && <b className="compte" aria-live="assertive">{compte}</b>}{gravant && <span className="gravant">{tr`Gravant`}</span>}</div>
          <div className="apila" style={{ margin: '12px 0' }}>
            {gravant ? <button className="boto perill" onClick={() => rec.current?.stop()}>{tr`Atura`}</button> : <button className="boto" disabled={compte !== null} onClick={grava}><Icona nom="video" mida={20} />{tr`Grava 8 segons`}</button>}
            <button className="boto enllac petit" disabled={gravant || compte !== null} onClick={() => { setFrontal(!frontal); void obre(!frontal); }}>{tr`Canvia de càmera`}</button>
          </div>
          <p className="nota" style={{ margin: '0 4px 20px' }}>{tr`Tens 5 segons per col·locar-te abans que comenci.`}</p>
        </>
      ) : (
        <>
          {cam === 'error' && <Avis>{tr`No s'ha pogut obrir la càmera. Revisa el permís a Configuració, o grava amb l'app Càmera i tria el vídeo.`}</Avis>}
          <div className="apila grup">
            <button className="boto" onClick={() => fitxer.current?.click()}><Icona nom="puja" mida={20} />{tr`Tria un vídeo`}</button>
            <button className="boto suau" disabled={cam === 'demanant'} onClick={() => void obre()}><Icona nom="video" mida={20} />{tr`Grava aquí amb guia`}</button>
          </div>
        </>
      )}
      <input ref={fitxer} type="file" accept="video/*" hidden aria-label={tr`Tria un vídeo`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void desa(f); }} />
      <Grup titol={tr`Com es grava bé`}>
        <Fila icona="mira" titol={vista === 'cara' ? tr`Davant teu, a l'alçada del pit` : tr`Darrere teu, en línia amb l'objectiu`} detall={vista === 'cara' ? tr`La càmera mira el pit, a uns 4 metres.` : tr`La càmera a l'alçada de les mans, a uns 4 metres, mirant cap on tires.`} />
        <Fila icona="persona" titol={tr`Sencer dins del requadre`} detall={tr`De cap a peus, i el pal dins de la imatge dalt de tot. El telèfon, quiet i dret.`} />
        <Fila icona="video" titol={tr`Millor a 60 fotogrames`} detall={tr`Amb l'app Càmera, a 60 per segon i velocitat normal, el tempo es mesura millor. Evita la càmera lenta.`} />
        <Fila icona="pany" titol={tr`El vídeo no surt del telèfon`} detall={tr`Ni es puja al núvol ni entra a la còpia de seguretat.`} />
      </Grup>
    </Pantalla>
  );
}

export function SwingDetall({ id, perfil }: { id: string; perfil: Perfil }) {
  const x = useLiveQuery(async () => (await bd.videos.get(id)) ?? null, [id]), pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? CAP;
  const v = useRef<HTMLVideoElement>(null), aturat = useRef(false), [blob, setBlob] = useState<Blob | null>(null);
  const [vel, setVel] = useState(0.25), [corre, setCorre] = useState(false), [t, setT] = useState(0), [eina, setEina] = useState<Eina>('cap'), [formes, setFormes] = useState<Forma[]>([]), [esq, setEsq] = useState(true), [prog, setProg] = useState<number | null>(null), [err, setErr] = useState<string | null>(null), [cm, setCm] = useState(perfil.alcadaCm ? String(perfil.alcadaCm) : '');
  const { pregunta, torrada } = useAvisos();
  useEffect(() => { if (x && !blob) setBlob(blobDe(x)); }, [x, blob]);
  useEffect(() => { let r = 0; const f = () => { r = requestAnimationFrame(f); const q = v.current; if (q) { setT((a) => (Math.abs(a - q.currentTime) > 0.015 ? q.currentTime : a)); setCorre(!q.paused); } }; r = requestAnimationFrame(f); return () => { cancelAnimationFrame(r); aturat.current = true; }; }, []);
  if (x === undefined) return <Pantalla titol={tr`Swing`} enrereA="/coach"><Carregant /></Pantalla>;
  if (!x) return <Pantalla titol={tr`Swing`} enrereA="/coach"><Estat icona="video" titol={tr`Aquest vídeo ja no hi és`} /></Pantalla>;
  const salta = (s: number) => { const q = v.current; if (q) { q.pause(); q.currentTime = Math.max(0, Math.min(x.durada - 0.01, s)); } };
  const juga = () => { const q = v.current; if (!q) return; if (q.paused) { q.playbackRate = vel; if (q.currentTime > x.durada - 0.1) q.currentTime = x.analisi ? Math.max(0, x.analisi.fases.inici - 0.3) : 0; void q.play(); } else q.pause(); };
  const analisi = async () => {
    const h = llegeixNombre(cm), alcadaCm = h !== null && h >= 120 && h <= 220 ? h : null; if (alcadaCm !== (perfil.alcadaCm ?? null)) void canviaPerfil({ alcadaCm });
    v.current?.pause(); aturat.current = false; setErr(null); setProg(0);
    try {
      const { llegeixVideo } = await import('../../lib/posa'), r = await llegeixVideo(blobDe(x), (p) => setProg(p), () => aturat.current);
      const a = analitza(r.fs, x.vista, { esquerra: perfil.esquerra, fps: r.fps, alcadaCm });
      if (!a) setErr(tr`No s'hi ha trobat un swing sencer. Comprova que es vegin les mans i el cos tota l'estona.`);
      else { await bd.videos.update(id, { analisi: a, punts: r.fs.map((f) => ({ t: Math.round(f.t * 1000) / 1000, p: f.p.map(([a1, b, c]): [number, number, number] => [Math.round(a1 * 1e4) / 1e4, Math.round(b * 1e4) / 1e4, Math.round(c * 100) / 100]) })) }); salta(a.fases.dalt); }
    } catch (e) { const m = (e as Error).message; if (m !== 'aturat') setErr(m === 'ningu' ? tr`No s'hi ha trobat cap persona sencera. Grava de més lluny i amb més llum.` : m === 'video' ? tr`Aquest vídeo no es pot llegir. Prova'n un altre.` : navigator.onLine ? tr`L'anàlisi ha fallat. Torna-ho a provar.` : tr`La primera vegada cal connexió per baixar l'anàlisi.`); }
    setProg(null);
  };
  const f = x.analisi?.fases, fasesL = f ? ([[tr`Inici`, f.inici], [tr`Dalt`, f.dalt], [tr`Impacte`, f.impacte], [tr`Final`, f.final]] as const) : [];
  return (
    <Pantalla titol={nomVista(x.vista)} enrereA="/coach" subtitol={dataHora(x.quan)}>
      {blob && <VideoDibuix blob={blob} video={v} punts={esq ? x.punts : null} eina={eina} formes={formes} setFormes={setFormes} alt="50dvh" />}
      <input type="range" className="linia-temps" min={0} max={x.durada} step={0.005} value={t} onChange={(e) => salta(Number(e.target.value))} aria-label={tr`Posició del vídeo`} />
      <div className="mandos"><button className="rodo" onClick={() => salta(t - 1 / 30)} aria-label={tr`Un fotograma enrere`}><Icona nom="enrere" /></button><button className="rodo gran" onClick={juga} aria-label={corre ? tr`Pausa` : tr`Reprodueix`}><Icona nom={corre ? 'pausa' : 'reprodueix'} mida={28} /></button><button className="rodo" onClick={() => salta(t + 1 / 30)} aria-label={tr`Un fotograma endavant`}><Icona nom="cap" /></button></div>
      <Segment bloc etiqueta={tr`Velocitat`} valor={String(vel)} onCanvi={(s) => { setVel(Number(s)); if (v.current) v.current.playbackRate = Number(s); }} opcions={VELOCITATS.map((q) => ({ v: String(q), t: textVel(q) }))} />
      {f && <div className="opcions" role="group" aria-label={tr`Moments del swing`}>{fasesL.map(([n, s]) => <button key={n} aria-pressed={Math.abs(t - s) < 0.03} onClick={() => salta(s)}>{n}</button>)}</div>}
      <Eines eina={eina} setEina={setEina} neteja={() => setFormes([])} hiHa={formes.length > 0} />
      {prog !== null ? <div className="carta farcit grup" role="status"><b>{prog < 0.05 ? tr`Preparant l'anàlisi…` : tr`Analitzant al telèfon…`}</b><div className="progres"><i style={{ width: `${Math.round(prog * 100)}%` }} /></div><button className="boto suau" onClick={() => { aturat.current = true; }}>{tr`Atura`}</button></div>
        : <>
          {err && <Avis>{err}</Avis>}
          {!x.analisi && <Grup peu={tr`Es fa tot al telèfon. La primera vegada baixa uns ${24} MB; millor amb wifi. Pot trigar un minut o més.`}><FilaText titol={tr`La teva alçada (cm)`} valor={cm} onCanvi={setCm} mode="numeric" lloc={tr`Opcional`} /></Grup>}
          {!x.analisi && <button className="boto grup" onClick={() => void analisi()}><Icona nom="persona" mida={20} />{tr`Analitza el swing`}</button>}
        </>}
      {x.analisi && prog === null && (
        <section className="grup"><h2>{tr`Què s'hi veu`}</h2>
          {x.analisi.obs.map((o) => <article className={`obs ${o.estat}`} key={o.id}><button className="obs-cap" onClick={() => { salta(o.t); scrollTo({ top: 0, behavior: 'smooth' }); }}><span><b>{o.titol}</b><small>{textConfianca(o.confianca)}</small></span><strong>{o.valor}</strong></button><p>{o.text}</p>{o.exercici && <p className="exercici"><b>{tr`Exercici.`}</b> {o.exercici}</p>}</article>)}
          {x.analisi.noMesurat.length > 0 && <p className="nota">{tr`Sense mesurar, perquè no es veia prou bé: ${x.analisi.noMesurat.join(', ')}.`}</p>}
          <p className="nota" style={{ marginTop: 8 }}>{tr`Ho calcula un programa a partir de la silueta, amb regles fixes. No és un professor. Amb una sola càmera no es pot saber la velocitat de la bola ni l'angle de la cara del pal.`}</p>
        </section>
      )}
      <Grup>
        {x.punts && <FilaInterruptor titol={tr`Mostra l'esquelet`} valor={esq} onCanvi={setEsq} />}
        <FilaTria titol={tr`Pal`} valor={x.palId ?? ''} onCanvi={(p) => void bd.videos.update(id, { palId: p || null })} opcions={[{ v: '', t: tr`Sense indicar` }, ...pals.map((p) => ({ v: p.id, t: nomPalDe(pals, p.id) }))]} />
        <FilaTria titol={tr`Vista`} valor={x.vista} onCanvi={(p) => void bd.videos.update(id, { vista: p as VistaSwing, analisi: null, punts: null })} opcions={[{ v: 'cara', t: tr`De cara` }, { v: 'darrere', t: tr`Des de darrere` }]} />
        <Fila icona="capes" titol={tr`Compara'l amb un altre`} a={`/coach/compara?a=${id}`} />
        {x.analisi && <Fila icona="torna" titol={tr`Torna a analitzar`} onClick={() => void analisi()} />}
        <Fila icona="paperera" perill titol={tr`Esborra el vídeo`} onClick={async () => { if (await pregunta({ titol: tr`Esborrar aquest vídeo?`, text: tr`Només és en aquest telèfon i no es podrà recuperar.`, accepta: tr`Esborra`, perill: true })) { await bd.videos.delete(id); torrada(tr`Vídeo esborrat`); ves('/coach', true); } }} />
      </Grup>
    </Pantalla>
  );
}

export function Compara({ inicial }: { inicial: string | null }) {
  const l = useLiveQuery(() => bd.videos.orderBy('quan').reverse().toArray());
  const [a, setA] = useState(inicial ?? ''), [b, setB] = useState(''), va = useRef<HTMLVideoElement>(null), vb = useRef<HTMLVideoElement>(null);
  const [da, setDa] = useState(0), [vel, setVel] = useState(0.25), [corre, setCorre] = useState(false), [pos, setPos] = useState(0), [ma, setMa] = useState(false), [eina, setEina] = useState<Eina>('cap'), [fa, setFa] = useState<Forma[]>([]), [fb, setFb] = useState<Forma[]>([]);
  const A = l?.find((x) => x.id === a) ?? null, B = l?.find((x) => x.id === b) ?? null;
  // Els dos vídeos s'alineen a l'impacte. Sense anàlisi, a la meitat, i es pot moure a mà
  const zero = (x: VideoSwing | null) => x?.analisi?.fases.impacte ?? (x ? x.durada / 2 : 0), ini = -1.6, fi = 0.9;
  const posa = (p: number) => { setPos(p); if (va.current && A) va.current.currentTime = Math.max(0, Math.min(A.durada - 0.01, zero(A) + p + da)); if (vb.current && B) vb.current.currentTime = Math.max(0, Math.min(B.durada - 0.01, zero(B) + p)); };
  const para = () => { va.current?.pause(); vb.current?.pause(); setCorre(false); };
  useEffect(() => { if (!corre) return; let id = 0; const f = () => { const q = vb.current; if (!q || !B) return; const p = q.currentTime - zero(B); setPos(p); if (p >= fi || q.ended) { para(); return; } id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [corre, B]);
  const juga = async () => { if (corre) { para(); return; } posa(pos >= fi - 0.05 ? ini : pos); await new Promise((r) => setTimeout(r, 120)); for (const q of [va.current, vb.current]) if (q) q.playbackRate = vel; await Promise.all([va.current?.play(), vb.current?.play()]).catch(() => {}); setCorre(true); };
  if (!l) return <Pantalla titol={tr`Compara`} enrereA="/coach"><Carregant /></Pantalla>;
  if (l.length < 2) return <Pantalla titol={tr`Compara`} enrereA="/coach"><Estat icona="capes" titol={tr`Calen dos vídeos`} text={tr`Quan en tinguis dos, els podràs veure costat a costat.`}><button className="boto petit" onClick={() => ves('/coach/nou')}>{tr`Vídeo nou`}</button></Estat></Pantalla>;
  const op = [{ v: '', t: tr`Tria'n un` }, ...l.map((x) => ({ v: x.id, t: `${dataHora(x.quan)} · ${nomVista(x.vista)}` }))];
  return (
    <Pantalla titol={tr`Compara`} enrereA="/coach">
      <div className="costat">{A ? <VideoDibuix key={a} blob={blobDe(A)} video={va} punts={null} eina={eina} formes={fa} setFormes={setFa} mirall={ma} alt="52dvh" onLlest={() => posa(pos)} /> : <div className="buit-video">A</div>}{B ? <VideoDibuix key={b} blob={blobDe(B)} video={vb} punts={null} eina={eina} formes={fb} setFormes={setFb} alt="52dvh" onLlest={() => posa(pos)} /> : <div className="buit-video">B</div>}</div>
      <input type="range" className="linia-temps" min={ini} max={fi} step={0.005} value={pos} disabled={!A || !B} onChange={(e) => { para(); posa(Number(e.target.value)); }} aria-label={tr`Posició dels dos vídeos`} />
      <div className="mandos"><button className="rodo" disabled={!B} onClick={() => { para(); posa(pos - 1 / 30); }} aria-label={tr`Un fotograma enrere`}><Icona nom="enrere" /></button><button className="rodo gran" disabled={!A || !B} onClick={() => void juga()} aria-label={corre ? tr`Pausa` : tr`Reprodueix`}><Icona nom={corre ? 'pausa' : 'reprodueix'} mida={28} /></button><button className="rodo" disabled={!B} onClick={() => { para(); posa(pos + 1 / 30); }} aria-label={tr`Un fotograma endavant`}><Icona nom="cap" /></button></div>
      <Segment bloc etiqueta={tr`Velocitat`} valor={String(vel)} onCanvi={(s) => { setVel(Number(s)); for (const q of [va.current, vb.current]) if (q) q.playbackRate = Number(s); }} opcions={VELOCITATS.map((q) => ({ v: String(q), t: textVel(q) }))} />
      <Eines eina={eina} setEina={setEina} neteja={() => { setFa([]); setFb([]); }} hiHa={fa.length + fb.length > 0} />
      <Grup peu={A && B && !(A.analisi && B.analisi) ? tr`Si analitzes els dos vídeos, s'alineen sols a l'impacte. Mentrestant, mou el primer a mà.` : tr`Alineats a l'impacte.`}>
        <FilaTria titol={tr`Vídeo A`} valor={a} onCanvi={(x) => { para(); setA(x); setFa([]); setDa(0); }} opcions={op} /><FilaTria titol={tr`Vídeo B`} valor={b} onCanvi={(x) => { para(); setB(x); setFb([]); }} opcions={op} />
        <FilaInterruptor titol={tr`Gira A com un mirall`} detall={tr`Per comparar un dretà amb un esquerrà`} valor={ma} onCanvi={setMa} />
        <div className="fila"><label className="fila-cos" htmlFor="da"><b>{tr`Mou A`}</b></label><input id="da" type="range" min={-1.5} max={1.5} step={0.01} value={da} onChange={(e) => { const d = Number(e.target.value); setDa(d); if (va.current && A) va.current.currentTime = Math.max(0, zero(A) + pos + d); }} style={{ width: '55%' }} /></div>
      </Grup>
    </Pantalla>
  );
}
