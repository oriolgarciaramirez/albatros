import type { Fotograma } from './swing';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';

/** Mida de la baixada, per avisar abans. Els fitxers són a la mateixa web i després queden desats al telèfon. */
export const MB_ANALISI = 24;
const ARREL = `${import.meta.env.BASE_URL}models/pose-1`;
let model: Promise<PoseLandmarker> | null = null;
export function carregaModel(): Promise<PoseLandmarker> {
  model ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const f = await FilesetResolver.forVisionTasks(ARREL);
    const crea = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: `${ARREL}/pose_landmarker_full.task`, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    return crea('GPU').catch(() => crea('CPU'));
  })();
  model.catch(() => { model = null; });
  return model;
}
export async function modelDesat(): Promise<boolean> { try { const c = await caches.open('model-cos'); return (await c.keys()).length >= 2; } catch { return false; } }

const espera = (v: HTMLVideoElement, e: string, ms = 4000) => new Promise<void>((ok, no) => { const t = setTimeout(() => no(new Error(e)), ms); v.addEventListener(e, () => { clearTimeout(t); ok(); }, { once: true }); });
export async function vesA(v: HTMLVideoElement, t: number) {
  if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return;
  const p = espera(v, 'seeked'); v.currentTime = t; await p;
}
export async function obreVideo(b: Blob): Promise<{ v: HTMLVideoElement; tanca: () => void }> {
  const u = URL.createObjectURL(b), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  try { await espera(v, 'loadeddata', 15000); } catch { URL.revokeObjectURL(u); throw new Error('video'); }
  // Els vídeos gravats amb el navegador no porten la durada fins que se n'arriba al final
  if (!Number.isFinite(v.duration)) { const p = espera(v, 'durationchange', 5000).catch(() => {}); v.currentTime = 1e7; await p; await vesA(v, 0); }
  return { v, tanca: () => { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); } };
}
/** Fotogrames per segon de debò: es reprodueix mig segon i es mira el temps de cada fotograma presentat. */
export async function mesuraFps(v: HTMLVideoElement): Promise<number | null> {
  if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return null;
  await vesA(v, Math.min(0.2, v.duration / 4));
  const t: number[] = []; let actiu = true;
  const f = (_: number, m: VideoFrameCallbackMetadata) => { t.push(m.mediaTime); if (actiu) v.requestVideoFrameCallback(f); };
  v.requestVideoFrameCallback(f); v.playbackRate = 0.5;
  try { await v.play(); await new Promise((r) => setTimeout(r, 1100)); } catch { return null; } finally { actiu = false; v.pause(); v.playbackRate = 1; }
  const d = t.slice(1).map((x, i) => x - t[i]!).filter((x) => x > 0.002).sort((a, b) => a - b);
  return d.length >= 5 ? Math.round(1 / d[Math.floor(d.length * 0.3)]!) : null;
}
/** Passa el vídeo pel model, primer a grans trets per trobar el swing i després fi al voltant. `avisa`: de 0 a 1. */
export async function llegeixVideo(b: Blob, avisa: (x: number) => void, atura: () => boolean): Promise<{ fs: Fotograma[]; fps: number | null }> {
  const m = await carregaModel(); avisa(0.05);
  const { v, tanca } = await obreVideo(b);
  try {
    const fps = await mesuraFps(v), k = v.videoWidth / v.videoHeight, e = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * e); c.height = Math.round(v.videoHeight * e);
    const x = c.getContext('2d', { willReadFrequently: false })!; let rel = performance.now();
    const un = async (t: number): Promise<Fotograma | null> => {
      if (atura()) throw new Error('aturat');
      await vesA(v, t); x.drawImage(v, 0, 0, c.width, c.height); rel += 33;
      const r = m.detectForVideo(c, rel), p = r.landmarks[0]; const f = p ? { t, p: p.map((q): [number, number, number] => [q.x * k, q.y, q.visibility ?? 1]) } : null; r.close?.(); return f;
    };
    const D = Math.min(v.duration, 20), gros: Fotograma[] = [], pas = 1 / 8;
    for (let t = 0.02; t < D; t += pas) { const f = await un(t); if (f) gros.push(f); avisa(0.05 + 0.3 * (t / D)); }
    if (gros.length < 6) throw new Error('ningu');
    // El swing és on les mans van més de pressa
    const { mans } = await import('./swing'); let q = 1, vm = 0;
    for (let i = 1; i < gros.length; i++) { const a = mans(gros[i - 1]!), z = mans(gros[i]!), s = Math.hypot(a.x - z.x, a.y - z.y) / (gros[i]!.t - gros[i - 1]!.t); if (s > vm) { vm = s; q = i; } }
    const c0 = gros[q]!.t, ini = Math.max(0.01, c0 - 2.2), fi = Math.min(D - 0.02, c0 + 1.3), pf = 1 / Math.min(60, Math.max(30, fps ?? 30)), fs: Fotograma[] = [];
    for (let t = ini; t < fi; t += pf) { const f = await un(t); if (f) fs.push(f); avisa(0.35 + 0.65 * ((t - ini) / (fi - ini))); }
    return { fs, fps };
  } finally { tanca(); }
}
