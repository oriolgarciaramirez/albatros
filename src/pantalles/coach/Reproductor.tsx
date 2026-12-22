import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { OSSOS, type Fotograma } from '../../lib/swing';
import { tr } from '../../lib/i18n';
import { Icona } from '../../ui/Icona';

export type Eina = 'cap' | 'linia' | 'cercle' | 'angle';
type Forma = { e: Exclude<Eina, 'cap'>; p: [number, number][] };
const COLORS = ['#d7f56c', '#ff6a4d', '#54c7ff'];

/** Vídeo amb dues capes a sobre: l'esquelet de l'anàlisi i el que l'usuari dibuixa. Les coordenades són fraccions de la imatge. */
export function VideoDibuix({ blob, video, punts, eina, formes, setFormes, mirall, alt, onLlest }: { blob: Blob; video: RefObject<HTMLVideoElement | null>; punts: Fotograma[] | null; eina: Eina; formes: Forma[]; setFormes: (f: Forma[]) => void; mirall?: boolean; alt: string; onLlest?: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null), nova = useRef<Forma | null>(null);
  const [url, setUrl] = useState(''), [prop, setProp] = useState(9 / 16);
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const estat = useRef({ punts, formes }); estat.current = { punts, formes };
  useEffect(() => {
    let id = 0; const pinta = () => {
      id = requestAnimationFrame(pinta); const c = cv.current, v = video.current; if (!c || !v) return;
      const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio); if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
      const x = c.getContext('2d')!; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.lineCap = 'round';
      const { punts: ps, formes: fs } = estat.current;
      if (ps?.length) { const f = ps.reduce((a, b) => (Math.abs(b.t - v.currentTime) < Math.abs(a.t - v.currentTime) ? b : a)); if (Math.abs(f.t - v.currentTime) < 0.09) { const X = (i: number) => (f.p[i]![0] / (w / h)) * w, Y = (i: number) => f.p[i]![1] * h; for (const [a, b] of OSSOS) if (Math.min(f.p[a]![2], f.p[b]![2]) > 0.45) { x.strokeStyle = '#0009'; x.lineWidth = 5; x.beginPath(); x.moveTo(X(a), Y(a)); x.lineTo(X(b), Y(b)); x.stroke(); x.strokeStyle = '#d7f56c'; x.lineWidth = 2.5; x.stroke(); } } }
      [...fs, ...(nova.current ? [nova.current] : [])].forEach((f, i) => {
        const p = f.p.map(([a, b]) => [a * w, b * h] as const); if (p.length < 2) return; x.strokeStyle = COLORS[i % 3]!; x.lineWidth = 3; x.beginPath();
        if (f.e === 'cercle') x.arc(p[0]![0], p[0]![1], Math.hypot(p[1]![0] - p[0]![0], p[1]![1] - p[0]![1]), 0, 7); else { x.moveTo(...p[0]!); p.slice(1).forEach((q) => x.lineTo(...q)); } x.stroke();
        if (f.e === 'angle' && p.length === 3) { const a = Math.atan2(p[0]![1] - p[1]![1], p[0]![0] - p[1]![0]), b = Math.atan2(p[2]![1] - p[1]![1], p[2]![0] - p[1]![0]); let g = Math.abs(((a - b) * 180) / Math.PI); if (g > 180) g = 360 - g; x.save(); if (mirall) { x.translate(p[1]![0], 0); x.scale(-1, 1); x.translate(-p[1]![0], 0); } x.font = '700 15px system-ui'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.strokeText(`${Math.round(g)}°`, p[1]![0] + 10, p[1]![1] - 8); x.fillText(`${Math.round(g)}°`, p[1]![0] + 10, p[1]![1] - 8); x.restore(); }
      });
    };
    id = requestAnimationFrame(pinta); return () => cancelAnimationFrame(id);
  }, [mirall, video]);
  const on = (e: PointerEvent): [number, number] => { const b = cv.current!.getBoundingClientRect(), x = (e.clientX - b.left) / b.width; return [mirall ? 1 - x : x, (e.clientY - b.top) / b.height]; };
  const baixa = (e: PointerEvent) => { if (eina === 'cap') return; e.currentTarget.setPointerCapture(e.pointerId); const p = on(e); if (eina === 'angle' && nova.current?.e === 'angle' && nova.current.p.length === 2) nova.current = { e: 'angle', p: [...nova.current.p, p] }; else nova.current = { e: eina, p: [p, p] }; };
  const mou = (e: PointerEvent) => { const f = nova.current; if (f && e.buttons) f.p = [...f.p.slice(0, -1), on(e)]; };
  const puja = () => { const f = nova.current; if (!f) return; if (f.e === 'angle' && f.p.length === 2) return; const [a, b] = [f.p[0]!, f.p.at(-1)!]; nova.current = null; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) setFormes([...formes, f]); };
  return (
    <div ref={caixa} className="video-caixa" style={{ aspectRatio: String(prop), maxHeight: alt, transform: mirall ? 'scaleX(-1)' : undefined }}>
      {url && <video ref={video} src={url} muted playsInline preload="auto" onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoWidth) setProp(v.videoWidth / v.videoHeight); onLlest?.(); }} />}
      <canvas ref={cv} style={{ touchAction: eina === 'cap' ? 'auto' : 'none', pointerEvents: eina === 'cap' ? 'none' : 'auto' }} onPointerDown={baixa} onPointerMove={mou} onPointerUp={puja} aria-hidden="true" />
    </div>
  );
}
export function Eines({ eina, setEina, neteja, hiHa }: { eina: Eina; setEina: (e: Eina) => void; neteja: () => void; hiHa: boolean }) {
  return <div className="opcions" role="group" aria-label={tr`Dibuixa sobre el vídeo`} style={{ margin: '8px 0' }}>{([['linia', tr`Línia`], ['cercle', tr`Cercle`], ['angle', tr`Angle`]] as const).map(([v, t]) => <button key={v} aria-pressed={eina === v} onClick={() => setEina(eina === v ? 'cap' : v)}>{t}</button>)}<button disabled={!hiHa} onClick={neteja} aria-label={tr`Esborra els dibuixos`}><Icona nom="paperera" mida={18} /></button></div>;
}
export type { Forma };
export const VELOCITATS = [1, 0.5, 0.25, 0.125];
export const textVel = (v: number) => (v === 1 ? '1×' : v === 0.5 ? '½×' : v === 0.25 ? '¼×' : '⅛×');
