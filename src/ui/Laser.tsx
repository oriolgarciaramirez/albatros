import { useEffect, useMemo, useRef, useState, type PointerEvent as Toc } from 'react';
import { createPortal } from 'react-dom';
import type { Camp, Perfil, Posicions, Punt } from '../tipus';
import { converteix, dist, nombre } from '../lib/format';
import { useCamps, useGps } from '../lib/ganxos';
import { distancia, rumb } from '../lib/geo';
import { tr } from '../lib/i18n';
import { ALT_BANDERA, apuntat, diferencia, distanciaOptica, ERROR_CALIBRAT, focalCalibrada, FOCAL_SORTIDA, orientacio, pixelsBandera, suavitza, type Focal, type Orientacio, type Tros } from '../lib/laser';
import { carregaContorns, type Contorn } from '../lib/relleu';
import { calPermis, laserVist, permisSensors } from '../lib/sensors';
import { vibraSiPot } from '../lib/resposta';
import { useDialeg } from './components';
import { Icona } from './Icona';

type Sensor = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
const CLAU_F = 'laser-focal', CLAU_ALT = 'laser-alcada', LINIA = 0.3;
const llegeix = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const desa = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* mode privat */ } };
const nomTros = (t: Tros['t']) => ({ g: tr`Green`, b: tr`Búnquer`, a: tr`Aigua`, c: tr`Carrer`, t: tr`Tee` })[t];
type Foto = { w: number; h: number; llarg: number; peu: number; cap: number; /** centre de la vista */ x: number; y: number; escala: number };
export type ForatLaser = { campId: string; pos: Posicions };

/** Telèmetre a pantalla sencera: apunta i llegeix, o congela la imatge i mesura la bandera. */
export default function Laser({ perfil, forat, competicio, posa, manual, tanca }: { perfil: Perfil; forat?: ForatLaser; competicio?: boolean; posa?: (metres: number) => void; manual?: () => void; tanca: () => void }) {
  const ref = useDialeg(tanca), video = useRef<HTMLVideoElement>(null), llenc = useRef<HTMLCanvasElement>(null), flux = useRef<MediaStream | null>(null), capa = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState<'intro' | 'viu' | 'foto' | 'linia1' | 'linia2'>(() => (laserVist() && !calPermis() ? 'viu' : 'intro'));
  const [camera, setCamera] = useState<'espera' | 'si' | 'no'>('espera'), [zoom, setZoom] = useState(1), [foto, setFoto] = useState<Foto | null>(null), [vista, setVista] = useState({ w: 0, h: 0 });
  const [focal, setFocal] = useState<Focal>(() => { const f = llegeix<number>(CLAU_F); return f ? { f, error: ERROR_CALIBRAT } : FOCAL_SORTIDA; }), [alcada, setAlcada] = useState(() => llegeix<number>(CLAU_ALT) ?? ALT_BANDERA), [avis, setAvis] = useState('');
  const gps = useGps(fase !== 'intro'), jo = gps.punt, u = perfil.unitat, calibrat = focal.error === ERROR_CALIBRAT;
  const contorns = useContorns(forat?.campId, forat ? null : jo);
  // Brúixola: `nord` és el que cal sumar al rumb del sensor. En un iPhone es calcula mentre el telèfon va inclinat, que és quan la brúixola és fiable
  const sensor = useRef<{ o: Orientacio | null; alt: number | null; nord: number | null; fix: boolean }>({ o: null, alt: null, nord: null, fix: false }), [mira, setMira] = useState<{ rumb: number; alt: number } | null>(null), [ambSensor, setAmbSensor] = useState(false);
  useEffect(() => {
    if (fase === 'intro') return;
    const s = sensor.current, absolut = 'ondeviceorientationabsolute' in window, nom = absolut ? 'deviceorientationabsolute' : 'deviceorientation';
    const f = (ev: Event) => {
      const e = ev as Sensor; if (e.alpha === null || e.beta === null || e.gamma === null) return; const o = orientacio(e.alpha, e.beta, e.gamma);
      if (!s.o) setAmbSensor(true); s.o = o; s.alt = s.alt === null ? o.alt : s.alt + (o.alt - s.alt) * 0.35;
      if (s.fix) return;
      if (typeof e.webkitCompassHeading === 'number') { if ((e.webkitCompassAccuracy ?? 0) >= 0 && o.pla > 0.45) s.nord = suavitza(s.nord, e.webkitCompassHeading - o.dalt, s.nord === null ? 1 : 0.08); } else if (absolut || e.absolute) s.nord = 0;
    };
    addEventListener(nom, f); const id = setInterval(() => { const { o, alt, nord } = s; setMira(o && alt !== null && nord !== null ? { rumb: (o.rumb + nord + 360) % 360, alt } : null); }, 120);
    return () => { removeEventListener(nom, f); clearInterval(id); };
  }, [fase === 'intro']);
  useEffect(() => {
    if (fase === 'intro') return; let mort = false;
    const obre = async () => {
      if (flux.current || document.hidden) return;
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
        if (mort) { s.getTracks().forEach((t) => t.stop()); return; } flux.current = s; const v = video.current!; v.srcObject = s; await v.play().catch(() => {}); setCamera('si');
      } catch { if (!mort) setCamera('no'); }
    };
    const atura = () => { flux.current?.getTracks().forEach((t) => t.stop()); flux.current = null; }, vis = () => { if (document.hidden) atura(); else void obre(); };
    void obre(); document.addEventListener('visibilitychange', vis); return () => { mort = true; document.removeEventListener('visibilitychange', vis); atura(); };
  }, [fase === 'intro']);
  useEffect(() => { const c = capa.current!, f = () => setVista({ w: c.clientWidth, h: c.clientHeight }), o = new ResizeObserver(f); f(); o.observe(c); return () => o.disconnect(); }, []);

  const v = video.current, vw = v?.videoWidth ?? 0, vh = v?.videoHeight ?? 0, cobreix = vw && vista.w ? Math.max(vista.w / vw, vista.h / vh) : 0, llarg = Math.max(vw, vh);
  const pantallaF = focal.f * (llarg ? llarg * cobreix : Math.max(vista.w, vista.h)) * zoom;
  const centre = forat?.pos.centre ?? null, alGreen = jo && centre ? distancia(jo, centre) : null, prop = alGreen !== null && alGreen < 700;
  const davant = useMemo(() => (jo && mira && mira.alt > -35 ? apuntat(jo, mira.rumb, contorns.filter((c) => c.t === 'g' || c.t === 'b' || c.t === 'a')) : []), [jo?.lat, jo?.lng, mira && Math.round(mira.rumb), mira && mira.alt > -35, contorns]);
  const alCentre = prop && mira && jo && Math.abs(diferencia(rumb(jo, centre!), mira.rumb)) < Math.max(5, (Math.atan(14 / alGreen!) * 180) / Math.PI);
  const verd = davant.find((x) => x.t === 'g' && (!alGreen || !alCentre || Math.abs(x.centre - alGreen) < 40)), primer = davant[0];
  const llegit: { m: number; t: string; peu: string } | null = alCentre ? { m: alGreen!, t: tr`Centre del green`, peu: verd && verd.des > 0 ? tr`Entrada ${dist(verd.des, u)} · Fons ${dist(verd.fins, u)}` : '' }
    : primer ? { m: primer.des || primer.fins, t: primer.des ? tr`${nomTros(primer.t)}, entrada` : tr`${nomTros(primer.t)}, fons`, peu: primer.des ? tr`Per passar-ho, ${dist(primer.fins, u)}` : '' } : null;
  // Rètols sobre la imatge: cada cosa al seu lloc segons cap on mires
  const retols = useMemo(() => {
    if (!jo) return []; const l: { k: string; p: Punt; t: string; m: number; c: string }[] = []; if (prop) l.push({ k: 'g', p: centre!, t: tr`Green`, m: alGreen!, c: 'g' });
    const mig = (c: Contorn) => ({ lat: c.p.reduce((s, q) => s + q.lat, 0) / c.p.length, lng: c.p.reduce((s, q) => s + q.lng, 0) / c.p.length });
    const altres = contorns.filter((c) => c.t !== 'c' && c.t !== 't' && !(c.t === 'g' && prop)).map((c, i) => { const p = mig(c); return { k: `${c.t}${i}`, p, t: nomTros(c.t), m: distancia(jo, p), c: c.t }; }).filter((x) => x.m > 12 && x.m < (x.c === 'g' ? 450 : 260)).sort((a, b) => a.m - b.m).slice(0, 10); return [...l, ...altres];
  }, [jo?.lat, jo?.lng, contorns, prop, alGreen]);

  const engega = async () => { desa('laser-vist', 1); await permisSensors(); setFase('viu'); };
  const dispara = () => {
    const c = llenc.current!; if (!v || !vw || camera !== 'si') return; c.width = vw; c.height = vh; c.getContext('2d')!.drawImage(v, 0, 0); vibraSiPot(15);
    const px = pixelsBandera(prop ? Math.max(20, alGreen!) : 120, alcada, llarg, focal.f), escala = Math.min(vista.h * 0.24 / px, 14 * cobreix), peu = vh / 2;
    setFoto({ w: vw, h: vh, llarg, peu, cap: peu - px, x: vw / 2, y: peu - px / 2, escala: Math.max(cobreix, escala) }); setFase('foto');
  };
  const optica = foto ? distanciaOptica(alcada, foto.h / 2 - foto.cap, foto.h / 2 - foto.peu, foto.llarg, focal) : null;
  const linia = () => {
    const s = sensor.current; if (s.alt === null || !cobreix) return;
    if (fase === 'linia1') { alt1.current = s.alt; vibraSiPot(15); setFase('linia2'); return; }
    const f = focalCalibrada((LINIA * vista.h) / cobreix / llarg, alt1.current, s.alt); if (f) { desa(CLAU_F, f); setFocal({ f, error: ERROR_CALIBRAT }); setAvis(tr`Càmera calibrada`); setFase('viu'); vibraSiPot([15, 60, 15]); } else { setAvis(tr`No quadra. Torna-ho a provar amb una cosa ben lluny.`); setFase('linia1'); }
  };
  const alt1 = useRef(0);
  useEffect(() => { if (!avis) return; const id = setTimeout(() => setAvis(''), 3500); return () => clearTimeout(id); }, [avis]);
  const alinea = () => { const s = sensor.current; if (!jo || !centre || !s.o) return; s.nord = rumb(jo, centre) - s.o.rumb; s.fix = true; vibraSiPot(15); setAvis(tr`Direcció alineada amb la bandera`); };
  const num = (m: number) => nombre(Math.round(converteix(m, u))), calibrant = fase === 'linia1' || fase === 'linia2', viu = fase === 'viu';

  const posats: number[] = [], rotulats = !viu || !mira || !jo ? [] : retols.flatMap((r) => {
    const d = diferencia(rumb(jo, r.p), mira.rumb), x = vista.w / 2 + Math.tan((d * Math.PI) / 180) * pantallaF, y = vista.h / 2 + Math.tan((mira.alt * Math.PI) / 180) * pantallaF - (r.c === 'g' ? 54 : 14);
    // Dos rètols a sobre no es llegeixen: es queda el del green i, dels altres, el més proper
    if (Math.abs(d) > 50 || x < -40 || x > vista.w + 40 || y < 100 || y > vista.h - 190 || (r.c !== 'g' && posats.some((q) => Math.abs(q - x) < 104))) return []; if (r.c !== 'g') posats.push(x); return [{ ...r, x, y }];
  });
  return createPortal(
    <div className="laser vel" role="dialog" aria-modal="true" aria-label={tr`Làser`} tabIndex={-1} ref={ref} data-fase={fase} data-llest={viu && cobreix ? 'si' : undefined}>
      <div className="laser-camp" ref={capa}>
        <video ref={video} muted playsInline autoPlay hidden={fase === 'intro' || fase === 'foto'} style={{ transform: `scale(${calibrant ? 1 : zoom})` }} />
        <canvas ref={llenc} hidden={fase !== 'foto'} style={foto ? { width: foto.w, height: foto.h, transform: `translate(${vista.w / 2 - foto.x * foto.escala}px, ${vista.h * 0.38 - foto.y * foto.escala}px) scale(${foto.escala})` } : undefined} />
        {rotulats.map((r) => <span key={r.k} className={`laser-retol ${r.c}`} style={{ transform: `translate(${r.x}px, ${r.y}px) translate(-50%, -100%)` }}>{r.t} <b>{num(r.m)}</b></span>)}
        {(viu || calibrant) && <div className={`laser-mira ${viu && llegit ? 'agafat' : ''}`} aria-hidden="true"><i /></div>}
        {calibrant && <div className="laser-linia" style={{ top: `${(0.5 + (fase === 'linia1' ? -LINIA : LINIA)) * 100}%` }} aria-hidden="true" />}
      </div>
      {fase === 'foto' && foto && <Marques foto={foto} vista={vista} mou={(x) => setFoto({ ...foto, ...x })} />}
      <button className="rodo laser-tanca" onClick={tanca} aria-label={tr`Tanca`}><Icona nom="x" mida={20} /></button>

      {fase === 'intro' && <div className="laser-intro"><Icona nom="laser" mida={44} /><h2>{tr`Làser`}</h2>
        <p>{tr`Apunta i llegeix la distància al green, als búnquers i a l'aigua. Surt del GPS i de cap on mires.`}</p>
        <p>{tr`Per a la bandera, prem Mesura: congela la imatge i la distància surt de l'alçada de la bandera.`}</p>
        <p className="petita">{tr`Un iPhone no deixa fer servir el seu làser a una app web. Per això cada mesura surt amb el seu marge.`}</p>
        <button className="boto" onClick={() => void engega()}>{tr`Engega el làser`}</button>{manual && <button className="boto enllac" onClick={manual}>{tr`Escriu la del meu telèmetre`}</button>}</div>}

      {viu && <>
        <div className="laser-lectura" aria-live="polite">{llegit ? <><span>{llegit.t}</span><b className="xifra">{num(llegit.m)}<small>{u}</small></b><em>{llegit.peu}{llegit.peu && ' · '}{tr`GPS ±${nombre(Math.round(jo!.precisio))} m`}</em></>
          : <p>{camera === 'no' ? tr`Sense permís de càmera. Pots donar-lo a Configuració, Safari.` : gps.error === 'denegat' ? tr`Sense permís d'ubicació: pots mesurar igualment la bandera.` : !jo ? tr`Buscant senyal GPS…` : !ambSensor ? tr`Sense brúixola: pots mesurar igualment la bandera.` : !mira ? tr`Mira a terra un segon i torna a aixecar el telèfon.` : contorns.length || centre ? tr`Apunta al green, a un búnquer o a l'aigua` : tr`Aquí no hi ha cap camp dibuixat. Mesura la bandera.`}</p>}</div>
        <div className="laser-peu">
          <div className="laser-zoom" role="radiogroup" aria-label={tr`Ampliació`}>{[1, 3, 6].map((z) => <button key={z} role="radio" aria-checked={zoom === z} onClick={() => setZoom(z)}>{z}×</button>)}</div>
          <button className="boto laser-boto" disabled={camera !== 'si'} onClick={dispara}><Icona nom="mira" mida={22} />{tr`Mesura la bandera`}</button>
          <p>{tr`Posa la creu al peu de la bandera i prem.`}</p>
          <div className="laser-extra">{ambSensor && <button onClick={() => setFase('linia1')}>{calibrat ? tr`Torna a calibrar` : tr`Calibra la càmera`}</button>}{prop && mira && <button onClick={alinea}>{tr`Miro la bandera`}</button>}{manual && <button onClick={manual}>{tr`Escriu-la`}</button>}</div>
          {competicio && <p>{tr`Mode competició. Consulta les regles locals: poden prohibir els mesuradors de distància.`}</p>}
        </div></>}

      {calibrant && <div className="laser-peu"><h2>{tr`Calibra la càmera`} · {fase === 'linia1' ? '1/2' : '2/2'}</h2><p>{fase === 'linia1' ? tr`Tria una cosa lluny, a més de 30 metres. Posa-la just a la línia groga i prem.` : tr`Ara inclina el telèfon fins que la mateixa cosa torni a quedar a la línia groga, i prem.`}</p><button className="boto laser-boto" onClick={linia}>{tr`És a la línia`}</button><button className="boto enllac" onClick={() => setFase('viu')}>{tr`Deixa-ho`}</button></div>}

      {fase === 'foto' && foto && <>
        <div className="laser-lectura" aria-live="polite"><span>{tr`Fins a la bandera`}</span><b className="xifra">{optica ? num(optica.metres) : '–'}<small>{u}</small></b><em>{optica ? tr`Marge ±${num(optica.error)} ${u}` : tr`Separa les dues marques`}{prop && ` · ${tr`Centre del green ${num(alGreen!)}`}`}</em></div>
        <div className="laser-peu">
          <div className="laser-zoom" role="group" aria-label={tr`Ampliació`}><button aria-label={tr`Redueix`} onClick={() => setFoto({ ...foto, y: (foto.peu + foto.cap) / 2, escala: Math.max(cobreix || 0.1, foto.escala / 1.5) })}>−</button><button aria-label={tr`Amplia`} onClick={() => setFoto({ ...foto, y: (foto.peu + foto.cap) / 2, escala: Math.min(24, foto.escala * 1.5) })}>+</button></div>
          <p>{tr`Porta cada marca al peu i a la punta de la bandera.`}</p>
          <div className="laser-zoom" role="radiogroup" aria-label={tr`Què mesures`}>{([[ALT_BANDERA, tr`Bandera 2,13 m`], [1.75, tr`Persona 1,75 m`]] as const).map(([h, t]) => <button key={h} role="radio" aria-checked={alcada === h} onClick={() => { setAlcada(h); desa(CLAU_ALT, h); }}>{t}</button>)}</div>
          <div className="botons"><button className="boto suau" onClick={() => { setFoto(null); setFase('viu'); }}>{tr`Repeteix`}</button>{posa && <button className="boto" disabled={!optica} onClick={() => optica && posa(optica.metres)}>{tr`Fes-la servir`}</button>}</div>
          {!calibrat && ambSensor && <div className="laser-extra"><button onClick={() => { setFoto(null); setFase('linia1'); }}>{tr`Calibra la càmera per reduir el marge`}</button></div>}
        </div></>}
      {avis && <div className="laser-avis" role="status">{avis}</div>}
    </div>, document.body);
}

/** Contorns del camp de la partida o, si no n'hi ha cap, del camp on ets */
function useContorns(campId: string | undefined, jo: Punt | null): Contorn[] {
  const { camps } = useCamps(), [l, setL] = useState<Contorn[]>([]);
  const id = campId ?? (jo && camps ? camps.map((c: Camp) => ({ id: c.id, m: distancia(jo, c) })).filter((x) => x.m < 2500).sort((a, b) => a.m - b.m)[0]?.id : undefined);
  useEffect(() => { let mort = false; setL([]); if (id) void carregaContorns(id).then((c) => { if (!mort) setL(c); }); return () => { mort = true; }; }, [id]); return l;
}

function Marques({ foto, vista, mou }: { foto: Foto; vista: { w: number; h: number }; mou: (x: Partial<Foto>) => void }) {
  const agafa = useRef<{ x: number; y: number; f: Foto } | null>(null), aY = (p: number) => vista.h * 0.38 + (p - foto.y) * foto.escala;
  const comenca = (e: Toc<HTMLElement>) => { e.currentTarget.setPointerCapture(e.pointerId); agafa.current = { y: e.clientY, x: e.clientX, f: foto }; };
  const segueix = (q: 'peu' | 'cap' | 'tot') => (e: Toc<HTMLElement>) => {
    const a = agafa.current; if (!a) return; const dy = (e.clientY - a.y) / foto.escala, dx = (e.clientX - a.x) / foto.escala;
    if (q === 'tot') mou({ x: a.f.x - dx, y: a.f.y - dy }); else if (q === 'peu') mou({ peu: Math.max(foto.cap + 6, a.f.peu + dy) }); else mou({ cap: Math.min(foto.peu - 6, a.f.cap + dy) });
  };
  const tecla = (q: 'peu' | 'cap') => (e: React.KeyboardEvent) => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (!d) return; e.preventDefault(); mou({ [q]: foto[q] + d }); };
  const fi = () => { agafa.current = null; };
  return <><div className="laser-fons" onPointerDown={comenca} onPointerMove={segueix('tot')} onPointerUp={fi} onPointerCancel={fi} />
    {(['cap', 'peu'] as const).map((q) => <div key={q} className={`laser-marca ${q}`} style={{ top: aY(foto[q]) }}><button role="slider" aria-label={q === 'cap' ? tr`Punta de la bandera` : tr`Peu de la bandera`} aria-valuenow={Math.round(foto[q])} aria-valuemin={0} aria-valuemax={foto.h} onKeyDown={tecla(q)} onPointerDown={comenca} onPointerMove={segueix(q)} onPointerUp={fi} onPointerCancel={fi}>{q === 'cap' ? tr`Punta` : tr`Peu`}</button></div>)}</>;
}
